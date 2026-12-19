/** Pure Etsy rules: titles, tags, "when made" and the draft listing body. Shared by client and server. */
import type { Format } from "@/lib/types";

export const ETSY_TITLE_MAX = 140;
export const ETSY_TAG_MAX = 20;
export const ETSY_TAGS_MAX = 13;

/**
 * Etsy titles: up to 140 characters, and each of % : & + at most once.
 * Strips characters Etsy rejects and cuts at a word boundary.
 */
export function cleanEtsyTitle(raw: string): string {
  let t = raw
    .normalize("NFC")
    .replace(/\s+/g, " ")
    // Etsy's own rule: letters, digits, punctuation, math symbols, spaces, ™ © ®.
    .replace(/[^\p{L}\p{Nd}\p{P}\p{Sm}\p{Zs}™©®]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const swaps: Record<string, string> = { "&": " and ", "+": " ", ":": " -", "%": " percent" };
  for (const ch of Object.keys(swaps)) {
    const first = t.indexOf(ch);
    if (first === -1) continue;
    t = t.slice(0, first + 1) + t.slice(first + 1).split(ch).join(swaps[ch]);
  }
  t = t.replace(/\s+/g, " ").trim();
  if (t.length <= ETSY_TITLE_MAX) return t;
  const cut = t.slice(0, ETSY_TITLE_MAX + 1);
  const space = cut.lastIndexOf(" ");
  return (space > 80 ? cut.slice(0, space) : cut.slice(0, ETSY_TITLE_MAX)).replace(/[\s,\-|/]+$/, "");
}

/** Etsy tags: up to 13, each up to 20 characters of letters, numbers, spaces, - and '. */
export function cleanEtsyTags(raw: string | string[]): string[] {
  const parts = Array.isArray(raw) ? raw : raw.split(",");
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of parts) {
    const tag = p
      .normalize("NFC")
      .replace(/\s+/g, " ")
      // Etsy's own rule: letters, digits, spaces, - ' ™ © ®.
      .replace(/[^\p{L}\p{Nd}\p{Zs}\-'™©®]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, ETSY_TAG_MAX)
      .trim();
    if (tag && !seen.has(tag.toLowerCase())) {
      seen.add(tag.toLowerCase());
      out.push(tag);
    }
  }
  return out.slice(0, ETSY_TAGS_MAX);
}

/** Etsy only allows resale of vintage items: at least 20 years old. */
export function isEtsyVintage(year: number, now = new Date()): boolean {
  return year <= now.getFullYear() - 20;
}

/**
 * Etsy's "when made" value for a vintage item. Decades before 2000 are fixed
 * ("1990s"); Etsy re-buckets the 2000s every January so the vintage line
 * (20 years ago) falls on a boundary, e.g. "2000_2005" in 2025.
 */
export function etsyWhenMade(year: number, now = new Date()): string {
  if (!isEtsyVintage(year, now)) throw new Error(`Etsy only allows vintage items (made in ${now.getFullYear() - 20} or earlier).`);
  if (year < 2000) return `${Math.floor(year / 10) * 10}s`;
  const cutoff = now.getFullYear() - 20;
  if (cutoff < 2009) return `2000_${cutoff}`;
  if (year <= 2009) return "2000_2009";
  return `2010_${cutoff}`;
}

/** Typical packed size, so calculated-shipping profiles can quote. Ounces and inches. */
export const ETSY_PACKAGE: Record<Format, { weight: number; length: number; width: number; height: number }> = {
  vhs: { weight: 9, length: 7.6, width: 4.2, height: 1.2 },
  cassette: { weight: 3, length: 4.4, width: 2.8, height: 0.7 },
  cd: { weight: 4, length: 5.6, width: 4.9, height: 0.4 },
};

export interface EtsyDraftSource {
  format: Format;
  releaseYear: number;
  priceCents: number;
  etsyTitle: string;
  etsyDescription: string;
  etsyTags: string[];
}

export interface EtsyDraftSettings {
  taxonomyId: number;
  shippingProfileId: number;
  readinessStateId: number;
}

/**
 * Fields for POST /v3/application/shops/{shop_id}/listings (form-encoded; Etsy
 * creates it as a draft). Tags go as one comma-separated string.
 */
export function buildEtsyDraft(item: EtsyDraftSource, s: EtsyDraftSettings, now = new Date()) {
  const title = cleanEtsyTitle(item.etsyTitle);
  if (!title) throw new Error("Add an Etsy title first.");
  if (!item.etsyDescription.trim()) throw new Error("Add an Etsy description first.");
  const pkg = ETSY_PACKAGE[item.format];
  return {
    quantity: 1,
    title,
    description: item.etsyDescription.trim(),
    price: item.priceCents / 100,
    who_made: "someone_else",
    when_made: etsyWhenMade(item.releaseYear, now),
    is_supply: false,
    type: "physical",
    taxonomy_id: s.taxonomyId,
    shipping_profile_id: s.shippingProfileId,
    readiness_state_id: s.readinessStateId,
    tags: cleanEtsyTags(item.etsyTags).join(","),
    should_auto_renew: false,
    item_weight: pkg.weight,
    item_weight_unit: "oz",
    item_length: pkg.length,
    item_width: pkg.width,
    item_height: pkg.height,
    item_dimensions_unit: "in",
  };
}

/** Picks the most likely Etsy category for each format from the seller taxonomy. */
export function guessTaxonomy(nodes: { id: number; path: string }[], format: Format): number | null {
  // The category itself must be the media ("Cassettes"), not gear for it ("Cassette Players").
  const want: Record<Format, RegExp> = {
    vhs: /^(vhs( tapes?)?|video ?tapes?)$/i,
    cassette: /^(audio )?cassettes?( tapes?)?$/i,
    cd: /^(cds?|compact discs?)$/i,
  };
  const hits = nodes.filter((n) => want[format].test((n.path.split(" > ").pop() ?? "").trim()));
  // Prefer the media departments over, say, craft supplies.
  const media = hits.find((n) => /^(music|movies|books, movies)/i.test(n.path));
  return (media ?? hits[0])?.id ?? null;
}
