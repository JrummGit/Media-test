import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaJSONSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/beta/json-schema";
import { findSimilar } from "@/lib/duplicates";
import { normalizeRefresh, priceFloorCents, REFRESH_SCHEMA, type ListingSnapshot, type Suggestion } from "@/lib/refresh-shape";
import type { ListingRules } from "@/lib/rules";
import { decodeEntities, guessFormat, type EtsyListing, type SaleLine } from "@/lib/sheet";

let client: Anthropic | null = null;

export function snapshot(l: EtsyListing): ListingSnapshot {
  return {
    title: decodeEntities(l.title),
    tags: (l.tags ?? []).map(decodeEntities),
    priceCents: Math.round((l.price.amount / l.price.divisor) * 100),
    autoRenew: l.should_auto_renew !== false,
  };
}

const money = (n: number) => `$${n.toFixed(2)}`;
const counted = (l: SaleLine) => !/canceled|refunded/i.test(l.status);

function systemPrompt(rules: ListingRules, floorCents: number): string {
  return `You help a small vintage media shop on Etsy (VHS tapes, cassettes, CDs) refresh listings that haven't sold in six months or more. For each listing, suggest changes that make a sale more likely, and only where they help. Leaving a field as it is is a fine answer.

How Etsy search works, briefly: it matches buyers' searches against the title and the 13 tags, so both should hold the phrases a buyer would actually type (the film or album name, the star, director or artist, the format, the decade, the genre, notable edition details). Front-load the title with the item's name and format. Use all 13 tags as distinct multi-word phrases, each at most 20 characters, and don't repeat the same words across many tags. Favorites show interest: an item with favorites but no sale is usually priced too high; an item with none is usually not being found (title and tags) or not wanted.

Rules:
- Only use facts already in the listing. Never add claims about condition, testing, rarity or edition that the listing doesn't make.
- Keep the seller's title style below.
- Price: follow the seller's pricing rules. Never raise a price. A cut of 10 to 30 percent is typical; deeper only for items with no favorites listed a year or more. Never go below ${money(floorCents / 100)} (cost plus Etsy fees).
- Suggest turning off auto-renew only for items that are cheap, have no favorites and have been listed over a year, where another $0.20 renewal is unlikely to pay off.

<pricing_rules>
${rules.pricing}
</pricing_rules>

<title_style>
${rules.titleStyle}
</title_style>`;
}

/** Asks Claude how to help one slow-selling listing. Throws with a message the seller can read. */
export async function suggestRefresh(
  listing: EtsyListing,
  months: number,
  all: EtsyListing[],
  lines: SaleLine[],
  rules: ListingRules,
): Promise<{ before: ListingSnapshot; suggestion: Suggestion }> {
  const before = snapshot(listing);
  const floor = priceFloorCents(rules.costPerItemCents);
  const format = guessFormat(before.title, before.tags) || undefined;

  // What similar items in this shop sold for, and what this format usually sells for here.
  const soldPrice = new Map<number, number>();
  for (const l of lines) if (typeof l.listingId === "number" && counted(l)) soldPrice.set(l.listingId, l.unitPrice);
  const comps = findSimilar(
    all.filter((l) => l.listing_id !== listing.listing_id && soldPrice.has(l.listing_id)),
    before.title,
    format,
  ).map((l) => `- ${decodeEntities(l.title)}: sold for ${money(soldPrice.get(l.listing_id) ?? 0)}`);
  const sameFormat = lines
    .filter((l) => counted(l) && guessFormat(l.item) === format)
    .map((l) => l.unitPrice)
    .sort((a, b) => a - b);
  const median = sameFormat.length ? sameFormat[Math.floor(sameFormat.length / 2)] : null;

  const text = [
    `Title: ${before.title}`,
    `Tags (${before.tags.length}): ${before.tags.join(", ") || "(none)"}`,
    `Price: ${money(before.priceCents / 100)}`,
    `Listed: ${months} months ago, no sale since.`,
    `Favorites: ${listing.num_favorers ?? 0}`,
    `Auto-renew: ${before.autoRenew ? "on" : "off"}`,
    `Description:\n${decodeEntities(listing.description ?? "").slice(0, 1500) || "(none)"}`,
    "",
    median !== null ? `This shop's typical sale price for this format: ${money(median)} (from ${sameFormat.length} sales).` : "",
    comps.length ? `Similar items this shop has sold:\n${comps.join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  client ??= new Anthropic();
  let res;
  try {
    res = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 8000,
      // If the main model declines, the API retries on its default fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaJSONSchemaOutputFormat(REFRESH_SCHEMA) },
      system: systemPrompt(rules, floor),
      messages: [{ role: "user", content: text }],
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) throw new Error("The Claude API key isn't valid. Check ANTHROPIC_API_KEY.");
    if (error instanceof Anthropic.RateLimitError) throw new Error("Claude is busy right now. Try again in a minute.");
    if (error instanceof Anthropic.APIError) throw new Error(`Claude couldn't be reached (${error.status ?? "network"}). Try again.`);
    throw error;
  }
  if (res.stop_reason === "max_tokens" || !res.parsed_output) throw new Error("Claude's answer came back incomplete. Try again.");
  return { before, suggestion: normalizeRefresh(res.parsed_output as Record<string, unknown>, before, rules.costPerItemCents) };
}
