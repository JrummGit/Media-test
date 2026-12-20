"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { autofillConfigured } from "@/lib/autofill";
import { EtsyError, getListing, setListingPrice, updateListing } from "@/lib/etsy-client";
import { snapshot, suggestRefresh } from "@/lib/refresh";
import { BATCH, type Field, type ListingSnapshot, type Suggestion } from "@/lib/refresh-shape";
import { getRules } from "@/lib/settings";
import { loadShopData } from "@/lib/shop-data";
import { slowMovers } from "@/lib/stats";
import { serviceDb } from "@/lib/supabase/service";

const PAGE = "/admin/slow-movers";
const FIELDS: Field[] = ["price", "title", "tags", "autoRenew"];

const message = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/** Asks Claude for suggested updates to the chosen slow movers. */
export async function suggestUpdates(ids: number[]): Promise<{ ok: boolean; error?: string; failed: number }> {
  await requireAdmin();
  if (!autofillConfigured()) return { ok: false, error: "Suggestions need a Claude API key (ANTHROPIC_API_KEY).", failed: 0 };
  const data = await loadShopData();
  if (!data.ok) return { ok: false, error: "Couldn't reach Etsy just now. Try again in a minute.", failed: 0 };
  const wanted = new Set(ids.filter(Number.isSafeInteger));
  const picks = slowMovers(data.listings, data.lines).items.filter((i) => wanted.has(i.listing.listing_id)).slice(0, BATCH);
  if (!picks.length) return { ok: false, error: "Pick at least one listing.", failed: 0 };

  const results = await Promise.allSettled(
    picks.map((p) => suggestRefresh(p.listing, p.months, data.listings, data.lines, data.rules)),
  );
  const rows = results.flatMap((r, i) =>
    r.status === "fulfilled"
      ? [
          {
            listing_id: picks[i].listing.listing_id,
            status: "pending",
            before: r.value.before,
            suggestion: r.value.suggestion,
            applied_fields: [],
            created_at: new Date().toISOString(),
            applied_at: null,
          },
        ]
      : [],
  );
  if (rows.length) await serviceDb().from("listing_suggestions").upsert(rows);
  revalidatePath(PAGE);
  const failed = results.length - rows.length;
  const firstError = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
  return {
    ok: rows.length > 0,
    failed,
    error: firstError ? message(firstError.reason, "Claude couldn't review some listings. Try those again.") : undefined,
  };
}

async function loadRow(id: number) {
  const { data } = await serviceDb().from("listing_suggestions").select("*").eq("listing_id", id).maybeSingle();
  return data as
    | { listing_id: number; status: string; before: ListingSnapshot; suggestion: Suggestion; applied_fields: Field[] }
    | null;
}

/**
 * Makes the chosen changes on Etsy: price through the listing's inventory,
 * title, tags and auto-renew through the listing itself. Saves the listing as
 * it was just before, for undo.
 */
async function writeToEtsy(id: number, target: Partial<ListingSnapshot>, fields: Field[]): Promise<{ done: Field[]; error?: string }> {
  const rules = await getRules();
  const done: Field[] = [];
  let error: string | undefined;
  if (fields.includes("price") && target.priceCents) {
    try {
      await setListingPrice(id, target.priceCents, rules.etsy.readinessStateId);
      done.push("price");
    } catch (e) {
      error = message(e, "Etsy didn't accept the new price.");
    }
  }
  const patch: { title?: string; tags?: string[]; should_auto_renew?: boolean } = {};
  if (fields.includes("title") && target.title) patch.title = target.title;
  if (fields.includes("tags") && target.tags) patch.tags = target.tags;
  if (fields.includes("autoRenew") && target.autoRenew !== undefined) patch.should_auto_renew = target.autoRenew;
  if (Object.keys(patch).length) {
    try {
      await updateListing(id, patch);
      if (patch.title !== undefined) done.push("title");
      if (patch.tags !== undefined) done.push("tags");
      if (patch.should_auto_renew !== undefined) done.push("autoRenew");
    } catch (e) {
      error = message(e, "Etsy didn't accept the changes.");
    }
  }
  return { done, error };
}

export async function applyUpdate(id: number, fields: Field[]): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const row = await loadRow(id);
  if (!row || row.status !== "pending") return { ok: false, error: "This suggestion has already been handled. Refresh the page." };
  const chosen = FIELDS.filter((f) => fields.includes(f));
  if (!chosen.length) return { ok: false, error: "Tick at least one change." };
  let live: ListingSnapshot;
  try {
    live = snapshot(await getListing(id));
  } catch (e) {
    return { ok: false, error: e instanceof EtsyError && e.status === 404 ? "This listing is no longer on Etsy." : message(e, "Couldn't reach Etsy.") };
  }
  const s = row.suggestion;
  const { done, error } = await writeToEtsy(
    id,
    { priceCents: s.priceCents ?? undefined, title: s.title ?? undefined, tags: s.tags ?? undefined, autoRenew: s.turnOffAutoRenew ? false : undefined },
    chosen,
  );
  if (done.length) {
    await serviceDb()
      .from("listing_suggestions")
      .update({ status: "applied", before: live, applied_fields: done, applied_at: new Date().toISOString() })
      .eq("listing_id", id);
  }
  revalidatePath(PAGE);
  return { ok: done.length > 0 && !error, error: error && done.length ? `Some changes were made, but: ${error}` : error };
}

/** Puts back what the applied changes replaced. */
export async function undoUpdate(id: number): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const row = await loadRow(id);
  if (!row || row.status !== "applied") return { ok: false, error: "Nothing to undo. Refresh the page." };
  const { done, error } = await writeToEtsy(id, row.before, row.applied_fields);
  if (done.length === row.applied_fields.length) {
    await serviceDb().from("listing_suggestions").update({ status: "undone" }).eq("listing_id", id);
  }
  revalidatePath(PAGE);
  return { ok: !error, error };
}

export async function dismissUpdate(id: number) {
  await requireAdmin();
  await serviceDb().from("listing_suggestions").update({ status: "dismissed" }).eq("listing_id", id).eq("status", "pending");
  revalidatePath(PAGE);
}
