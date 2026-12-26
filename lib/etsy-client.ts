import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { inventoryWithPrice, type EtsyInventory } from "@/lib/refresh-shape";
import type { EtsyCarrier, EtsyShippingProfile } from "@/lib/shop-plan";
import type { EtsyListing, EtsyReceipt } from "@/lib/sheet";
import { serviceDb } from "@/lib/supabase/service";

/**
 * Etsy Open API v3. The seller connects their shop once (OAuth with PKCE);
 * tokens live in the etsy_connection table and refresh themselves.
 */
const API = "https://api.etsy.com/v3";
// transactions_r: read orders for the Google Sheets sales tab.
// shops_w: create shop sections and change shipping profiles (Shop setup page).
export const ETSY_SCOPES = ["listings_r", "listings_w", "shops_r", "shops_w", "transactions_r"];

export const etsyConfigured = () => Boolean(process.env.ETSY_KEYSTRING && process.env.ETSY_SHARED_SECRET);
const keystring = () => process.env.ETSY_KEYSTRING!;
/** Etsy wants "keystring:shared_secret" in x-api-key. */
const apiKey = () => `${process.env.ETSY_KEYSTRING}:${process.env.ETSY_SHARED_SECRET}`;

export class EtsyError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const b64url = (buf: Buffer) => buf.toString("base64url");

export function newPkce() {
  const verifier = b64url(randomBytes(48));
  return { verifier, challenge: b64url(createHash("sha256").update(verifier).digest()), state: b64url(randomBytes(16)) };
}

export function authorizeUrl(redirectUri: string, state: string, challenge: string): string {
  const q = new URLSearchParams({
    response_type: "code",
    client_id: keystring(),
    redirect_uri: redirectUri,
    scope: ETSY_SCOPES.join(" "),
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  return `https://www.etsy.com/oauth/connect?${q}`;
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(`${API}/public/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "x-api-key": apiKey() },
    body: new URLSearchParams({ client_id: keystring(), ...body }),
    cache: "no-store",
  });
  if (!res.ok) throw new EtsyError(await errorText(res, "Etsy didn't accept the sign-in."), res.status);
  return res.json();
}

async function errorText(res: Response, fallback: string): Promise<string> {
  try {
    const j = await res.json();
    return j.error_description || j.error || fallback;
  } catch {
    return fallback;
  }
}

export interface EtsyConnection {
  userId: number;
  shopId: number;
  shopName: string | null;
  /** Permissions newer features need that this connection wasn't granted. */
  missingScopes: string[];
}

/** Finishes the OAuth sign-in: swaps the code for tokens and stores them with the shop. */
export async function completeConnection(code: string, verifier: string, redirectUri: string): Promise<EtsyConnection> {
  const t = await tokenRequest({ grant_type: "authorization_code", redirect_uri: redirectUri, code, code_verifier: verifier });
  const me = await call<{ user_id: number; shop_id: number | null }>(t.access_token, "/application/users/me");
  if (!me.shop_id) throw new EtsyError("That Etsy account doesn't have a shop.", 400);
  const shop = await call<{ shop_name?: string }>(t.access_token, `/application/shops/${me.shop_id}`).catch(() => ({ shop_name: undefined }));
  const { error } = await serviceDb().from("etsy_connection").upsert({
    id: 1,
    user_id: me.user_id,
    shop_id: me.shop_id,
    shop_name: shop.shop_name ?? null,
    access_token: t.access_token,
    refresh_token: t.refresh_token,
    expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(),
    scopes: ETSY_SCOPES,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new EtsyError("Connected, but couldn't save the connection. Has migration 0006 been run?", 500);
  return { userId: me.user_id, shopId: me.shop_id, shopName: shop.shop_name ?? null, missingScopes: [] };
}

export async function getConnection(): Promise<EtsyConnection | null> {
  const { data } = await serviceDb().from("etsy_connection").select("*").eq("id", 1).maybeSingle();
  if (!data) return null;
  const granted: string[] = data.scopes ?? [];
  return { userId: data.user_id, shopId: data.shop_id, shopName: data.shop_name, missingScopes: ETSY_SCOPES.filter((s) => !granted.includes(s)) };
}

export async function disconnect() {
  await serviceDb().from("etsy_connection").delete().eq("id", 1);
}

/** A live access token, refreshed when it's within a minute of expiring. */
async function accessToken(): Promise<{ token: string; shopId: number }> {
  const db = serviceDb();
  const { data } = await db.from("etsy_connection").select("*").eq("id", 1).maybeSingle();
  if (!data) throw new EtsyError("Connect your Etsy shop in Settings first.", 401);
  if (new Date(data.expires_at).getTime() - Date.now() > 60_000) return { token: data.access_token, shopId: data.shop_id };
  let t: TokenResponse;
  try {
    t = await tokenRequest({ grant_type: "refresh_token", refresh_token: data.refresh_token });
  } catch {
    throw new EtsyError("The Etsy connection has expired. Reconnect your shop in Settings.", 401);
  }
  await db
    .from("etsy_connection")
    .update({
      access_token: t.access_token,
      refresh_token: t.refresh_token,
      expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  return { token: t.access_token, shopId: data.shop_id };
}

async function call<T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("x-api-key", apiKey());
  if (token) headers.set("authorization", `Bearer ${token}`);
  const res = await fetch(`${API}${path}`, { ...init, headers, cache: "no-store" });
  if (!res.ok) throw new EtsyError(await errorText(res, `Etsy returned an error (${res.status}).`), res.status);
  return res.json();
}

/** Calls the API as the connected shop. `path` may use {shop_id}. */
async function shopCall<T>(path: string, init?: RequestInit): Promise<T> {
  const { token, shopId } = await accessToken();
  return call<T>(token, path.replace("{shop_id}", String(shopId)), init);
}

export interface ShippingProfile {
  id: number;
  title: string;
}
export interface ProcessingProfile {
  id: number;
  label: string;
}
export interface TaxonomyOption {
  id: number;
  path: string;
}

export async function listShippingProfiles(): Promise<ShippingProfile[]> {
  const r = await shopCall<{ results: { shipping_profile_id: number; title: string; is_deleted?: boolean }[] }>(
    "/application/shops/{shop_id}/shipping-profiles",
  );
  return r.results.filter((p) => !p.is_deleted).map((p) => ({ id: p.shipping_profile_id, title: p.title }));
}

export async function listProcessingProfiles(): Promise<ProcessingProfile[]> {
  const r = await shopCall<{
    results: {
      readiness_state_id: number;
      readiness_state: string;
      min_processing_days?: number;
      max_processing_days?: number;
      processing_days_display_label?: string;
    }[];
  }>("/application/shops/{shop_id}/readiness-state-definitions");
  return r.results.map((p) => {
    const days = p.processing_days_display_label || (p.min_processing_days != null ? `${p.min_processing_days}–${p.max_processing_days} days` : "");
    return { id: p.readiness_state_id, label: [p.readiness_state.replace(/_/g, " "), days].filter(Boolean).join(", ") };
  });
}

interface TaxonomyNode {
  id: number;
  name: string;
  children?: TaxonomyNode[];
}

/** Etsy's media categories (VHS, cassettes, CDs and their neighbours), with full paths. */
export async function listMediaTaxonomy(): Promise<TaxonomyOption[]> {
  const r = await call<{ results: TaxonomyNode[] }>(null, "/application/seller-taxonomy/nodes");
  const out: TaxonomyOption[] = [];
  const walk = (n: TaxonomyNode, trail: string[]) => {
    const path = [...trail, n.name];
    if (!n.children?.length && /vhs|video|cassette|\bcds?\b|compact disc|movies|music|recorded/i.test(path.join(" "))) out.push({ id: n.id, path: path.join(" > ") });
    n.children?.forEach((c) => walk(c, path));
  };
  r.results.forEach((n) => walk(n, []));
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

/** Creates a draft listing and returns its id. Etsy takes this one form-encoded. */
export async function createDraftListing(fields: Record<string, string | number | boolean>): Promise<number> {
  const body = new URLSearchParams(Object.entries(fields).map(([k, v]) => [k, String(v)]));
  const r = await shopCall<{ listing_id: number }>("/application/shops/{shop_id}/listings", { method: "POST", body });
  return r.listing_id;
}

export async function uploadListingImage(listingId: number, image: Blob, rank: number, altText: string) {
  const form = new FormData();
  form.append("image", image, `photo-${rank}.jpg`);
  form.append("rank", String(rank));
  form.append("alt_text", altText.slice(0, 500));
  await shopCall(`/application/shops/{shop_id}/listings/${listingId}/images`, { method: "POST", body: form });
}

/** Every listing in the shop that the seller can still see, across states. */
/** Every listing in the shop, in every state. `images` adds each listing's photos (for thumbnails). */
export async function listAllListings(opts: { images?: boolean } = {}): Promise<EtsyListing[]> {
  const out: EtsyListing[] = [];
  for (const state of ["active", "draft", "sold_out", "expired", "inactive"]) {
    for (let offset = 0; offset < 10_000; offset += 100) {
      const r = await shopCall<{ results: EtsyListing[] }>(`/application/shops/{shop_id}/listings?state=${state}&limit=100&offset=${offset}${opts.images ? "&includes=Images" : ""}`);
      out.push(...r.results);
      if (r.results.length < 100) break;
    }
  }
  return out;
}

/** Every order (receipt) in the shop, newest first. Needs the transactions_r permission. */
export async function listAllReceipts(): Promise<EtsyReceipt[]> {
  const out: EtsyReceipt[] = [];
  for (let offset = 0; offset < 20_000; offset += 100) {
    const r = await shopCall<{ results: EtsyReceipt[] }>(`/application/shops/{shop_id}/receipts?limit=100&offset=${offset}&sort_on=created&sort_order=desc`);
    out.push(...r.results);
    if (r.results.length < 100) break;
  }
  return out;
}

export const etsyEditUrl = (listingId: number | string) => `https://www.etsy.com/your/shops/me/listing-editor/edit/${listingId}`;

/**
 * Uses the Etsy connection so it doesn't lapse: Etsy drops a connection
 * that goes unused for 90 days. Returns false when no shop is connected.
 */
export async function touchConnection(): Promise<boolean> {
  if (!etsyConfigured() || !(await getConnection())) return false;
  await accessToken();
  return true;
}

/** One listing as it is on Etsy now. */
export async function getListing(listingId: number): Promise<EtsyListing> {
  return shopCall<EtsyListing>(`/application/listings/${listingId}`);
}

/** Changes a listing's title, tags or auto-renew. Tags are sent comma-separated. */
export async function updateListing(
  listingId: number,
  fields: { title?: string; tags?: string[]; should_auto_renew?: boolean; shop_section_id?: number },
) {
  const body = new URLSearchParams();
  if (fields.title !== undefined) body.set("title", fields.title);
  if (fields.tags !== undefined) body.set("tags", fields.tags.join(","));
  if (fields.should_auto_renew !== undefined) body.set("should_auto_renew", String(fields.should_auto_renew));
  if (fields.shop_section_id !== undefined) body.set("shop_section_id", String(fields.shop_section_id));
  if (![...body.keys()].length) return;
  await shopCall(`/application/shops/{shop_id}/listings/${listingId}`, { method: "PATCH", body });
}

/**
 * Sets a listing's price through its inventory. Throws with a readable message
 * when the listing has variations with their own prices.
 */
export async function setListingPrice(listingId: number, priceCents: number, fallbackReadiness: number | null) {
  const inv = await shopCall<EtsyInventory>(`/application/listings/${listingId}/inventory`);
  const body = inventoryWithPrice(inv, priceCents, fallbackReadiness);
  if (!body) throw new EtsyError("This listing has more than one price (variations). Change its price in Etsy.", 422);
  await shopCall(`/application/listings/${listingId}/inventory`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

// ---- Shop setup: sections and shipping ----------------------------------------

export async function listShopSections(): Promise<{ shop_section_id: number; title: string }[]> {
  const r = await shopCall<{ results: { shop_section_id: number; title: string }[] }>("/application/shops/{shop_id}/sections");
  return r.results;
}

export async function createShopSection(title: string): Promise<number> {
  const r = await shopCall<{ shop_section_id: number }>("/application/shops/{shop_id}/sections", {
    method: "POST",
    body: new URLSearchParams({ title }),
  });
  return r.shop_section_id;
}

/** Every shipping profile with its destinations and upgrades. */
export async function listShippingProfilesFull(): Promise<EtsyShippingProfile[]> {
  const r = await shopCall<{ results: EtsyShippingProfile[] }>("/application/shops/{shop_id}/shipping-profiles");
  return r.results.filter((p) => !p.is_deleted);
}

export async function listUsCarriers(): Promise<EtsyCarrier[]> {
  const r = await call<{ results: EtsyCarrier[] }>(null, "/application/shipping-carriers?origin_country_iso=US");
  return r.results;
}

export async function updateShippingDestination(
  profileId: number,
  destinationId: number,
  f: { primary: number; secondary: number; carrierId: number; mailClass: string },
) {
  const body = new URLSearchParams({
    primary_cost: f.primary.toFixed(2),
    secondary_cost: f.secondary.toFixed(2),
    destination_country_iso: "US",
    shipping_carrier_id: String(f.carrierId),
    mail_class: f.mailClass,
  });
  await shopCall(`/application/shops/{shop_id}/shipping-profiles/${profileId}/destinations/${destinationId}`, { method: "PUT", body });
}

export async function createShippingUpgrade(
  profileId: number,
  u: { name: string; price: number; secondaryPrice: number; carrierId: number | null; mailClass: string | null },
) {
  const body = new URLSearchParams({
    type: "0",
    upgrade_name: u.name,
    price: u.price.toFixed(2),
    secondary_price: u.secondaryPrice.toFixed(2),
  });
  if (u.carrierId && u.mailClass) {
    body.set("shipping_carrier_id", String(u.carrierId));
    body.set("mail_class", u.mailClass);
  } else {
    // Etsy needs a delivery estimate one way or the other.
    body.set("min_delivery_days", "2");
    body.set("max_delivery_days", "5");
  }
  await shopCall(`/application/shops/{shop_id}/shipping-profiles/${profileId}/upgrades`, { method: "POST", body });
}
