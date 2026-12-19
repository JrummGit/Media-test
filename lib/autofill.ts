import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaJSONSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/beta/json-schema";
import { AUTOFILL_SCHEMA, normalizeAutofill, type AutofillResult } from "@/lib/autofill-shape";
import type { ListingRules } from "@/lib/rules";
import { serviceDb } from "@/lib/supabase/service";
import { FORMAT_LABEL, type Condition, type Format, type ImageRole } from "@/lib/types";

export const autofillConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

export interface AutofillRequest {
  images: { role: ImageRole; path: string }[];
  format: Format;
  condition: Condition;
  sealed: boolean;
  notes: string;
}

let client: Anthropic | null = null;

function systemPrompt(rules: ListingRules): string {
  return `You help a small vintage media shop list VHS tapes, cassettes and CDs on its own site and on Etsy. You get photos of one item (front, back, sometimes the spine) and the seller's own notes. Read everything printed on the case: title, artist or studio, year, label, catalog number, barcode, edition markings, rating.

Fill in the listing following the seller's rules below. The seller's notes about condition and whether it's sealed are facts: use them as given, and never claim anything about condition, testing or playback that the notes don't say. If you can't read something or you're guessing (the year, a variant, rarity), still give your best answer, and add a short line to checkThese so the seller can confirm it.

Etsy buyers search by title, artist or studio, format, year and genre, so put those first in the Etsy title and cover them in the tags. Use plain text in descriptions (Etsy doesn't render Markdown): short lines, and "- " for list items.

<pricing_rules>
${rules.pricing}
</pricing_rules>

<title_style>
${rules.titleStyle}
</title_style>

<description_style>
${rules.descriptionStyle}
</description_style>

The seller's sign-off is added after your description automatically, so don't write one.`;
}

async function photo(path: string): Promise<Anthropic.Beta.BetaImageBlockParam | null> {
  // Bundled sample art (/seed/…svg) isn't a photo Claude can read.
  if (/^(\/|https?:)/.test(path)) return null;
  const { data } = await serviceDb().storage.from("item-images").download(path);
  if (!data) return null;
  const bytes = Buffer.from(await data.arrayBuffer()).toString("base64");
  return { type: "image", source: { type: "base64", media_type: "image/jpeg", data: bytes } };
}

/** Reads the photos with Claude and drafts the listing. Throws with a message the seller can read. */
export async function autofill(req: AutofillRequest, rules: ListingRules): Promise<AutofillResult> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const img of req.images) {
    const block = await photo(img.path);
    if (!block) continue;
    const what = img.role === "disc" ? "Photo of the tape or disc itself (its label can show the edition or catalog number):" : `${img.role} photo:`;
    content.push({ type: "text", text: what }, block);
  }
  if (!content.length) throw new Error("Add a front photo first. Autofill reads the photos.");
  content.push({
    type: "text",
    text: [
      `Format the seller picked: ${FORMAT_LABEL[req.format].replace(/s$/, "")} (correct it if the photos clearly show another format).`,
      `Condition: ${req.condition}.`,
      `Factory sealed: ${req.sealed ? "yes" : "no"}.`,
      `Seller's notes: ${req.notes.trim() || "(none)"}`,
    ].join("\n"),
  });

  client ??= new Anthropic();
  let res;
  try {
    res = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      // If the main model declines, the API retries on its default fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaJSONSchemaOutputFormat(AUTOFILL_SCHEMA) },
      system: systemPrompt(rules),
      messages: [{ role: "user", content }],
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) throw new Error("The Claude API key isn't valid. Check ANTHROPIC_API_KEY.");
    if (error instanceof Anthropic.RateLimitError) throw new Error("Claude is busy right now. Try again in a minute.");
    if (error instanceof Anthropic.APIError) throw new Error(`Claude couldn't read the photos (${error.status ?? "network"}). Try again.`);
    throw error;
  }
  if (res.stop_reason === "refusal") throw new Error("Claude declined to describe this item. Fill it in by hand.");
  if (res.stop_reason === "max_tokens" || !res.parsed_output) throw new Error("Claude's answer came back incomplete. Try again.");
  return normalizeAutofill(res.parsed_output as Record<string, unknown>, req.format, rules.descriptionFooter);
}
