/**
 * Suggested updates for a listing that isn't selling: what Claude returns, how
 * it's checked, and how a price change is turned into an Etsy inventory update. Pure.
 */
import { cleanEtsyTags, cleanEtsyTitle, ETSY_TAG_MAX, ETSY_TAGS_MAX } from "@/lib/etsy";
import { ETSY_FEES } from "@/lib/sheet";

export const REFRESH_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "Improved Etsy title (at most 140 characters), or the current title unchanged if it's already good." },
    tags: { type: "array", items: { type: "string" }, description: "Exactly 13 Etsy tags, each at most 20 characters, or the current tags if they're already good." },
    priceCents: { type: "integer", description: "Suggested price in US cents. The current price if it shouldn't change." },
    priceReasoning: { type: "string", description: "One sentence on the price." },
    turnOffAutoRenew: { type: "boolean", description: "True if this listing isn't worth renewing again at $0.20 every four months." },
    why: { type: "string", description: "One or two plain sentences for the seller: the main reason it hasn't sold and what the changes fix." },
  },
  required: ["title", "tags", "priceCents", "priceReasoning", "turnOffAutoRenew", "why"],
  additionalProperties: false,
} as const;

/** What a listing looks like now, for the suggestion and for undo. */
export interface ListingSnapshot {
  title: string;
  tags: string[];
  priceCents: number;
  autoRenew: boolean;
}

export interface Suggestion {
  /** Null when Claude would keep it as it is. */
  title: string | null;
  tags: string[] | null;
  priceCents: number | null;
  priceReasoning: string;
  turnOffAutoRenew: boolean;
  why: string;
}

/** How many listings Claude reviews in one go, so a batch finishes in about a minute. */
export const BATCH = 8;

export type Field = "title" | "tags" | "price" | "autoRenew";

/** The lowest price that still covers Etsy's fees and what the item cost. */
export function priceFloorCents(costCents: number): number {
  const fixed = ETSY_FEES.processingFixed + ETSY_FEES.listingFee + costCents / 100;
  const keep = 1 - ETSY_FEES.transactionRate - ETSY_FEES.processingRate;
  return Math.ceil((fixed / keep) * 100);
}

const sameTags = (a: string[], b: string[]) =>
  a.length === b.length && [...a].map((t) => t.toLowerCase()).sort().join("|") === [...b].map((t) => t.toLowerCase()).sort().join("|");

/**
 * Tidies Claude's answer: Etsy's character rules, 13 tags, and a price that is
 * no higher than now, no lower than half of now, and never below cost plus fees.
 * Anything that comes out the same as today is left as null (no change).
 */
export function normalizeRefresh(raw: Record<string, unknown>, now: ListingSnapshot, costCents: number): Suggestion {
  const title = cleanEtsyTitle(String(raw.title ?? ""));
  // An over-long tag cut to 20 characters reads as nonsense, so it's dropped instead.
  const tags = cleanEtsyTags((Array.isArray(raw.tags) ? raw.tags.map(String) : []).filter((t) => t.trim().length <= ETSY_TAG_MAX)).slice(0, ETSY_TAGS_MAX);
  let price = Math.round(Number(raw.priceCents));
  if (!Number.isFinite(price) || price <= 0) price = now.priceCents;
  const floor = Math.max(priceFloorCents(costCents), Math.ceil(now.priceCents / 2));
  price = Math.min(now.priceCents, Math.max(price, floor));
  return {
    title: title && title !== now.title ? title : null,
    tags: tags.length >= 5 && !sameTags(tags, now.tags) ? tags : null,
    priceCents: price !== now.priceCents ? price : null,
    priceReasoning: String(raw.priceReasoning ?? "").trim(),
    turnOffAutoRenew: Boolean(raw.turnOffAutoRenew) && now.autoRenew,
    why: String(raw.why ?? "").trim(),
  };
}

export const hasChanges = (s: Suggestion) => Boolean(s.title || s.tags || s.priceCents || s.turnOffAutoRenew);

// ---- Price changes go through Etsy's inventory endpoint ---------------------

interface InventoryMoney {
  amount: number;
  divisor: number;
}

export interface EtsyInventory {
  products: {
    sku?: string | null;
    is_deleted?: boolean;
    property_values?: { property_id: number; property_name?: string | null; scale_id?: number | null; value_ids: number[]; values: string[] }[];
    offerings: { quantity: number; is_enabled: boolean; is_deleted?: boolean; price: InventoryMoney; readiness_state_id?: number | null }[];
  }[];
  price_on_property?: number[];
  quantity_on_property?: number[];
  sku_on_property?: number[];
  readiness_state_on_property?: number[];
}

/**
 * The body for Etsy's updateListingInventory with a new price, keeping
 * everything else as it is. Null when the listing has more than one price
 * (variations), which is safer to change in Etsy itself.
 */
export function inventoryWithPrice(inv: EtsyInventory, priceCents: number, fallbackReadiness: number | null) {
  const products = inv.products.filter((p) => !p.is_deleted);
  const offerings = products.flatMap((p) => p.offerings.filter((o) => !o.is_deleted));
  if (!products.length || offerings.length !== 1) return null;
  const readiness = offerings[0].readiness_state_id ?? fallbackReadiness;
  if (!readiness) return null;
  return {
    products: products.map((p) => ({
      sku: p.sku ?? "",
      property_values: (p.property_values ?? []).map((v) => ({
        property_id: v.property_id,
        value_ids: v.value_ids,
        values: v.values,
        ...(v.scale_id ? { scale_id: v.scale_id } : {}),
        ...(v.property_name ? { property_name: v.property_name } : {}),
      })),
      offerings: p.offerings
        .filter((o) => !o.is_deleted)
        .map((o) => ({ price: priceCents / 100, quantity: o.quantity, is_enabled: o.is_enabled, readiness_state_id: o.readiness_state_id ?? readiness })),
    })),
    price_on_property: inv.price_on_property ?? [],
    quantity_on_property: inv.quantity_on_property ?? [],
    sku_on_property: inv.sku_on_property ?? [],
    readiness_state_on_property: inv.readiness_state_on_property ?? [],
  };
}
