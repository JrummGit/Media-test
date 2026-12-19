/** What Claude returns when it reads a listing's photos, and how it's tidied for the form. Pure. */
import { cleanEtsyTags, cleanEtsyTitle } from "@/lib/etsy";
import { splitList } from "@/lib/listing";
import { FORMATS, type Format } from "@/lib/types";

export const AUTOFILL_SCHEMA = {
  type: "object",
  properties: {
    format: { type: "string", enum: ["vhs", "cassette", "cd"] },
    title: { type: "string", description: "The film or album title only." },
    creator: { type: "string", description: "Studio or distributor for VHS; artist for music." },
    releaseYear: { type: "integer", description: "Year this release came out. Your best estimate if it isn't printed." },
    identifiers: { type: "string", description: "Catalog number, UPC, label or edition details you can read, or an empty string." },
    genres: { type: "array", items: { type: "string" }, description: "1 to 3 genres." },
    shopTags: { type: "array", items: { type: "string" }, description: "Up to 8 short tags for the shop's own search." },
    priceCents: { type: "integer", description: "Suggested price in US cents, following the seller's pricing rules." },
    priceReasoning: { type: "string", description: "One or two sentences: which pricing rule applied and why." },
    etsyTitle: { type: "string", description: "Etsy title, at most 140 characters, front-loaded with what buyers search for." },
    etsyDescription: { type: "string", description: "Etsy description in plain text, without the seller's sign-off footer." },
    etsyTags: { type: "array", items: { type: "string" }, description: "Exactly 13 Etsy tags, each at most 20 characters." },
    checkThese: {
      type: "array",
      items: { type: "string" },
      description: "Things the seller should double-check: guesses, unreadable text, possible rare variants.",
    },
  },
  required: [
    "format",
    "title",
    "creator",
    "releaseYear",
    "identifiers",
    "genres",
    "shopTags",
    "priceCents",
    "priceReasoning",
    "etsyTitle",
    "etsyDescription",
    "etsyTags",
    "checkThese",
  ],
  additionalProperties: false,
} as const;

export interface AutofillResult {
  format: Format;
  title: string;
  creator: string;
  releaseYear: number | null;
  genres: string[];
  tags: string[];
  priceCents: number | null;
  priceReasoning: string;
  etsyTitle: string;
  etsyDescription: string;
  etsyTags: string[];
  checkThese: string[];
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Tidies Claude's answer and adds the seller's footer word for word. */
export function normalizeAutofill(raw: Record<string, unknown>, fallbackFormat: Format, footer: string, now = new Date()): AutofillResult {
  const year = Number(raw.releaseYear);
  const price = Number(raw.priceCents);
  const body = str(raw.etsyDescription, 9000);
  const foot = footer.trim();
  return {
    format: FORMATS.includes(raw.format as Format) ? (raw.format as Format) : fallbackFormat,
    title: str(raw.title, 160),
    creator: str(raw.creator, 120),
    releaseYear: Number.isInteger(year) && year >= 1950 && year <= now.getFullYear() + 1 ? year : null,
    genres: splitList(strs(raw.genres), 3),
    tags: splitList(strs(raw.shopTags), 8),
    // Rounded to whole cents, inside the form's $1–$10,000 range.
    priceCents: Number.isFinite(price) && price >= 100 && price <= 1_000_000 ? Math.round(price) : null,
    priceReasoning: str(raw.priceReasoning, 600),
    etsyTitle: cleanEtsyTitle(str(raw.etsyTitle, 300)),
    etsyDescription: foot && !body.includes(foot) ? `${body}\n\n${foot}` : body,
    etsyTags: cleanEtsyTags(strs(raw.etsyTags)),
    checkThese: strs(raw.checkThese).map((s) => s.trim().slice(0, 300)).filter(Boolean).slice(0, 8),
  };
}
