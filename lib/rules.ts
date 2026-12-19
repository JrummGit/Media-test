/** The seller's listing rules: what autofill follows and what Etsy drafts use. Pure, shared by client and server. */
import { FORMATS, type Format } from "@/lib/types";

export interface EtsyDefaults {
  /** Shipping profile per format, from the connected Etsy shop. */
  shippingProfileId: Record<Format, number | null>;
  /** Etsy category per format (seller taxonomy node id). */
  taxonomyId: Record<Format, number | null>;
  /** Processing profile ("ready to ship in 1–2 days"). */
  readinessStateId: number | null;
}

export interface ListingRules {
  /** Plain-language pricing rules Claude follows when suggesting a price. */
  pricing: string;
  /** How titles should read. */
  titleStyle: string;
  /** Tone and structure for descriptions. */
  descriptionStyle: string;
  /** Text added word for word to the end of every Etsy description. */
  descriptionFooter: string;
  /** What a typical item costs the seller, for profit in the Google Sheet. */
  costPerItemCents: number;
  /** Average postage the seller pays per order, subtracted from estimated profit. */
  postageCentsPerOrder: number;
  /** The seller's own Google Sheet, so the dashboard can link to it. */
  sheetUrl: string;
  etsy: EtsyDefaults;
}

const perFormat = <T>(v: T) => Object.fromEntries(FORMATS.map((f) => [f, v])) as Record<Format, T>;

export const DEFAULT_RULES: ListingRules = {
  pricing: [
    "Starting points (edit these to match your shop):",
    "- Common VHS: $8. Cult, horror, anime or hard-to-find VHS: $15–40.",
    "- Cassettes: $6 for common albums, $12–25 for sought-after ones.",
    "- CDs: $5 for common albums, $10–30 for out-of-print or collectible ones.",
    "- Factory sealed: about double the opened price.",
    "- Fair condition: take about a third off.",
    "End prices in .99.",
  ].join("\n"),
  titleStyle: "Title, Artist or Studio, Year, Format, then key details (Sealed, First Edition, Clamshell, Black Diamond…). No ALL CAPS.",
  descriptionStyle:
    "Friendly and short. Open with one line about what it is, then a short list: format, year, label or studio, catalog number if visible, condition. Mention anything a collector would care about. Don't invent facts you can't see.",
  descriptionFooter: "Ships within 2 business days, carefully packed. Please message me with any questions!",
  costPerItemCents: 150,
  postageCentsPerOrder: 650,
  sheetUrl: "",
  etsy: { shippingProfileId: perFormat(null), taxonomyId: perFormat(null), readinessStateId: null },
};

const text = (v: unknown, fallback: string, max = 4000) => (typeof v === "string" ? v.slice(0, max) : fallback);
const cents = (v: unknown, fallback: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 100_000 ? v : fallback);
const id = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null);

/** Whatever is stored (or sent from the form), made safe and complete. */
export function normalizeRules(raw: unknown): ListingRules {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const e = (r.etsy && typeof r.etsy === "object" ? r.etsy : {}) as Record<string, unknown>;
  const map = (v: unknown) => {
    const m = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
    return Object.fromEntries(FORMATS.map((f) => [f, id(m[f])])) as Record<Format, number | null>;
  };
  return {
    pricing: text(r.pricing, DEFAULT_RULES.pricing),
    titleStyle: text(r.titleStyle, DEFAULT_RULES.titleStyle),
    descriptionStyle: text(r.descriptionStyle, DEFAULT_RULES.descriptionStyle),
    descriptionFooter: text(r.descriptionFooter, DEFAULT_RULES.descriptionFooter),
    costPerItemCents: cents(r.costPerItemCents, DEFAULT_RULES.costPerItemCents),
    postageCentsPerOrder: cents(r.postageCentsPerOrder, DEFAULT_RULES.postageCentsPerOrder),
    sheetUrl: typeof r.sheetUrl === "string" && /^https:\/\/docs\.google\.com\/spreadsheets\/[\w\-/#?=&.%]+$/.test(r.sheetUrl.trim()) ? r.sheetUrl.trim() : "",
    etsy: { shippingProfileId: map(e.shippingProfileId), taxonomyId: map(e.taxonomyId), readinessStateId: id(e.readinessStateId) },
  };
}
