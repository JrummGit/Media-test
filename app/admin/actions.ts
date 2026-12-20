"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { etsyOnly } from "@/lib/mode";
import { getAdminItem } from "@/lib/admin-data";
import { autofill, autofillConfigured, type AutofillRequest } from "@/lib/autofill";
import type { AutofillResult } from "@/lib/autofill-shape";
import { sendShippedEmail } from "@/lib/email";
import { buildEtsyDraft } from "@/lib/etsy";
import { findSimilar, pairKey } from "@/lib/duplicates";
import { createDraftListing, disconnect, EtsyError, etsyConfigured, etsyEditUrl, getConnection, listAllListings, uploadListingImage } from "@/lib/etsy-client";
import { decodeEntities } from "@/lib/sheet";
import { slugify, uniqueSlug, validateListing, type ListingInput } from "@/lib/listing";
import { normalizeRules, type ListingRules } from "@/lib/rules";
import { dismissDuplicate, getRules, rotateSheetToken, saveRules } from "@/lib/settings";
import { serviceDb } from "@/lib/supabase/service";
import { CONDITIONS, FORMATS, type ImageRole, type ItemStatus } from "@/lib/types";

// Every action here starts with requireAdmin(): server actions are public
// endpoints, so the check can't live only in the page.

/** A one-time URL the browser uploads a photo to, straight into storage. */
export async function createImageUpload(): Promise<{ path: string; token: string }> {
  await requireAdmin();
  const path = `items/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.jpg`;
  const { data, error } = await serviceDb().storage.from("item-images").createSignedUploadUrl(path);
  if (error || !data) throw new Error("Couldn't prepare the photo upload. Try again.");
  return { path: data.path, token: data.token };
}

export type SaveResult = { ok: true; id: string; slug: string } | { ok: false; errors: Record<string, string> };

export async function saveListing(input: Partial<ListingInput>): Promise<SaveResult> {
  await requireAdmin();
  const result = validateListing(input);
  if (!result.ok) return result;
  const v = result.value;
  const db = serviceDb();

  // Keep an existing listing's web address; new ones get a readable, unique one.
  let slug: string;
  if (v.id) {
    const { data: existing } = await db.from("items").select("slug, status, etsy_listing_id").eq("id", v.id).maybeSingle();
    if (!existing) return { ok: false, errors: { form: "That listing no longer exists." } };
    // In Etsy-only mode a sent item is finished here; saving over it would mix up two items.
    if (etsyOnly() && existing.etsy_listing_id)
      return { ok: false, errors: { form: "This item is already on Etsy. Start a new listing for your next item, and edit this one on Etsy." } };
    if (existing.status === "sold" || existing.status === "reserved")
      return { ok: false, errors: { form: "This item is sold or being bought right now, so it can't be edited." } };
    slug = existing.slug;
  } else {
    const base = slugify(v.title, v.releaseYear);
    const { data: taken } = await db.from("items").select("slug").like("slug", `${base}%`);
    slug = uniqueSlug(base, new Set((taken ?? []).map((t) => t.slug)));
  }

  const row = {
    slug,
    title: v.title,
    creator: v.creator,
    format: v.format,
    release_year: v.releaseYear,
    genres: v.genres,
    tags: v.tags,
    condition: v.condition,
    sealed: v.sealed,
    notes: v.notes,
    price_cents: v.priceCents,
    status: v.status,
    featured: v.featured,
    accent: v.accent,
    ground: v.ground,
    etsy_title: v.etsyTitle || null,
    etsy_description: v.etsyDescription || null,
    etsy_tags: v.etsyTags,
    updated_at: new Date().toISOString(),
  };

  const { data: saved, error } = v.id
    ? await db.from("items").update(row).eq("id", v.id).select("id").single()
    : await db.from("items").insert(row).select("id").single();
  if (error || !saved) return { ok: false, errors: { form: "Saving failed. Try again in a moment." } };

  await db.from("item_images").delete().eq("item_id", saved.id);
  const { error: imgError } = await db.from("item_images").insert(
    v.images.map((img, n) => ({ item_id: saved.id, role: img.role, storage_path: img.path, width: img.width, height: img.height, sort: n })),
  );
  if (imgError) return { ok: false, errors: { form: "The listing saved, but its photos didn't. Try saving again." } };

  updateTag("catalog");
  return { ok: true, id: saved.id, slug };
}

export async function setItemStatus(id: string, status: Extract<ItemStatus, "draft" | "active">) {
  await requireAdmin();
  if (status !== "draft" && status !== "active") return;
  if (status === "active") {
    const { data: imgs } = await serviceDb().from("item_images").select("role").eq("item_id", id);
    const roles = new Set((imgs ?? []).map((i) => i.role));
    if (!roles.has("front") || !roles.has("back")) return; // open the listing to add photos first
  }
  // Never flip an item that's sold or mid-checkout.
  await serviceDb().from("items").update({ status, updated_at: new Date().toISOString() }).eq("id", id).in("status", ["draft", "active"]);
  updateTag("catalog");
}

export async function setFeatured(id: string, featured: boolean) {
  await requireAdmin();
  await serviceDb().from("items").update({ featured }).eq("id", id);
  updateTag("catalog");
}

export async function deleteListing(id: string) {
  await requireAdmin();
  await serviceDb().from("items").delete().eq("id", id).in("status", ["draft", "active"]);
  updateTag("catalog");
  redirect("/admin/listings");
}

export async function removeSampleItems() {
  await requireAdmin();
  await serviceDb().from("items").delete().eq("is_sample", true).in("status", ["draft", "active"]);
  updateTag("catalog");
}

export async function markShipped(orderId: string, trackingNumber: string) {
  await requireAdmin();
  const tracking = trackingNumber.trim().slice(0, 60) || null;
  const { data: order } = await serviceDb()
    .from("orders")
    .update({ status: "shipped", tracking_number: tracking, shipped_at: new Date().toISOString() })
    .eq("id", orderId)
    .neq("status", "shipped")
    .select("email")
    .maybeSingle();
  if (order?.email) await sendShippedEmail(order.email, tracking);
}

// ---- Claude autofill -------------------------------------------------------

export type AutofillResponse = { ok: true; result: AutofillResult } | { ok: false; error: string };

/** Reads the uploaded photos with Claude and drafts the listing, following the seller's rules. */
export async function autofillListing(req: AutofillRequest): Promise<AutofillResponse> {
  await requireAdmin();
  if (!autofillConfigured()) return { ok: false, error: "Autofill needs a Claude API key. Add ANTHROPIC_API_KEY to the site's settings." };
  const roles: ImageRole[] = ["front", "back", "spine", "inside", "disc", "detail"];
  const images = (Array.isArray(req.images) ? req.images : [])
    .filter((i) => i && roles.includes(i.role) && typeof i.path === "string" && /^items\/[\w\-/]+\.jpg$/.test(i.path))
    .slice(0, 6);
  if (!images.some((i) => i.role === "front")) return { ok: false, error: "Add a front photo first. Autofill reads the photos." };
  try {
    const result = await autofill(
      {
        images,
        format: FORMATS.includes(req.format) ? req.format : "vhs",
        condition: CONDITIONS.includes(req.condition) ? req.condition : "Very Good",
        sealed: Boolean(req.sealed),
        notes: String(req.notes ?? "").slice(0, 2000),
      },
      await getRules(),
    );
    return { ok: true, result };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Autofill failed. Try again." };
  }
}

export interface SimilarListing {
  title: string;
  state: string;
  quantity: number;
  price: number;
  editUrl: string;
}

/** Listings already in the Etsy shop that look like this item. Empty when Etsy isn't connected or can't be reached. */
export async function findOnEtsy(title: string, format: string): Promise<SimilarListing[]> {
  await requireAdmin();
  if (!etsyConfigured() || !(await getConnection())) return [];
  try {
    const listings = await listAllListings();
    return findSimilar(listings, String(title).slice(0, 300), FORMATS.includes(format as never) ? format : undefined).map((l) => ({
      title: decodeEntities(l.title),
      state: l.state,
      quantity: l.quantity,
      price: l.price.divisor ? l.price.amount / l.price.divisor : 0,
      editUrl: etsyEditUrl(l.listing_id),
    }));
  } catch {
    return [];
  }
}

/** Hides a "possible duplicates" pair on the dashboard. */
export async function notDuplicates(a: number, b: number) {
  await requireAdmin();
  if (Number.isSafeInteger(a) && Number.isSafeInteger(b)) await dismissDuplicate(pairKey(a, b));
  revalidatePath("/admin");
}

// ---- Settings ----------------------------------------------------------------

export async function saveListingRules(rules: ListingRules): Promise<{ ok: boolean }> {
  await requireAdmin();
  return { ok: await saveRules(normalizeRules(rules)) };
}

/** New Google Sheet links; the old ones stop working. */
export async function resetSheetLinks() {
  await requireAdmin();
  await rotateSheetToken();
}

export async function disconnectEtsy() {
  await requireAdmin();
  await disconnect();
}

// ---- Etsy ----------------------------------------------------------------------

export type EtsyResponse = { ok: true; url: string; warning?: string } | { ok: false; error: string };

/** Creates an Etsy draft from a saved listing, with its photos. The seller publishes it on Etsy. */
export async function sendToEtsy(itemId: string): Promise<EtsyResponse> {
  await requireAdmin();
  if (!etsyConfigured()) return { ok: false, error: "Etsy isn't set up yet. Add ETSY_KEYSTRING and ETSY_SHARED_SECRET to the site's settings." };
  const item = await getAdminItem(itemId);
  if (!item) return { ok: false, error: "That listing no longer exists." };
  if (item.isSample) return { ok: false, error: "This is a made-up sample item from the demo, so it can't go to Etsy." };
  if (item.etsyListingId === "pending") return { ok: false, error: "This item is already being sent to Etsy. Refresh in a moment." };
  if (item.etsyListingId) return { ok: true, url: etsyEditUrl(item.etsyListingId), warning: "This item is already on Etsy." };

  const { etsy } = await getRules();
  const taxonomyId = etsy.taxonomyId[item.format];
  const shippingProfileId = etsy.shippingProfileId[item.format];
  if (!taxonomyId || !shippingProfileId || !etsy.readinessStateId)
    return { ok: false, error: "Pick the Etsy category, shipping profile and processing time in Settings first." };

  let body;
  try {
    body = buildEtsyDraft(item, { taxonomyId, shippingProfileId, readinessStateId: etsy.readinessStateId });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "This listing isn't ready for Etsy." };
  }

  // Claim the item first so a double tap can't create two Etsy drafts.
  const db = serviceDb();
  const { data: claimed } = await db
    .from("items")
    .update({ etsy_listing_id: "pending", etsy_sent_at: new Date().toISOString() })
    .eq("id", item.id)
    .is("etsy_listing_id", null)
    .select("id");
  if (!claimed?.length) return { ok: false, error: "This item is already being sent to Etsy." };

  let listingId: number;
  try {
    listingId = await createDraftListing(body);
  } catch (e) {
    await db.from("items").update({ etsy_listing_id: null, etsy_sent_at: null }).eq("id", item.id);
    return { ok: false, error: e instanceof EtsyError ? `Etsy said: ${e.message}` : "Couldn't reach Etsy. Try again." };
  }
  await db.from("items").update({ etsy_listing_id: String(listingId) }).eq("id", item.id);

  // Front first, so it becomes the Etsy thumbnail; then the back and the tape or disc itself.
  const order: ImageRole[] = ["front", "back", "disc", "spine", "inside", "detail"];
  const photos = [...item.images].filter((i) => !/^(\/|https?:)/.test(i.path)).sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
  let failed = 0;
  for (const [n, img] of photos.entries()) {
    try {
      const { data } = await db.storage.from("item-images").download(img.path);
      if (!data) throw new Error("missing");
      const what = img.role === "disc" ? (item.format === "cd" ? "the disc" : "the tape") : `${img.role} of the case`;
      await uploadListingImage(listingId, data, n + 1, `${item.title} ${item.format === "cd" ? "CD" : item.format === "vhs" ? "VHS" : "cassette"}, ${what}`);
    } catch {
      failed++;
    }
  }
  updateTag("catalog");
  return {
    ok: true,
    url: etsyEditUrl(listingId),
    warning: failed ? `The draft is on Etsy, but ${failed} photo${failed > 1 ? "s" : ""} didn't upload. Add ${failed > 1 ? "them" : "it"} in Etsy.` : undefined,
  };
}
