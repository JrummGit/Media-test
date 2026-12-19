import "server-only";
import { EtsyError, etsyConfigured, getConnection, listAllListings, listAllReceipts } from "@/lib/etsy-client";
import type { ListingRules } from "@/lib/rules";
import { getRules } from "@/lib/settings";
import { saleLines, type EtsyListing, type SaleLine } from "@/lib/sheet";

export type ShopData =
  | { ok: true; rules: ListingRules; listings: EtsyListing[]; lines: SaleLine[]; salesAllowed: boolean }
  | { ok: false; reason: "not-connected" | "etsy-down"; rules: ListingRules };

/**
 * Everything the dashboard and the Google Sheet need, live from Etsy:
 * every listing, and every sale with estimated fees, cost, postage and profit.
 */
export async function loadShopData(): Promise<ShopData> {
  const rules = await getRules();
  if (!etsyConfigured() || !(await getConnection())) return { ok: false, reason: "not-connected", rules };
  try {
    const [listings, receipts] = await Promise.all([
      listAllListings(),
      // Orders need the "see your orders" permission, added after the first connection.
      listAllReceipts().catch((e) => {
        if (e instanceof EtsyError && (e.status === 401 || e.status === 403)) return null;
        throw e;
      }),
    ]);
    return {
      ok: true,
      rules,
      listings,
      lines: receipts ? saleLines(receipts, rules.costPerItemCents / 100, rules.postageCentsPerOrder / 100) : [],
      salesAllowed: receipts !== null,
    };
  } catch {
    return { ok: false, reason: "etsy-down", rules };
  }
}
