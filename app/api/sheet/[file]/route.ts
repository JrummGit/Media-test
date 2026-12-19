import { connection, type NextRequest } from "next/server";
import { sheetTokenMatches } from "@/lib/settings";
import { loadShopData } from "@/lib/shop-data";
import { inventoryTable, salesTable, SALES_HEADER, toCsv, type Cell } from "@/lib/sheet";
import { serviceDb } from "@/lib/supabase/service";
import type { Format } from "@/lib/types";

// Large shops take a few dozen Etsy calls.
export const maxDuration = 60;

const csv = (rows: Cell[][], status = 200) =>
  new Response(toCsv(rows), { status, headers: { "content-type": "text/csv; charset=utf-8", "cache-control": "no-store" } });
const note = (message: string, status = 200) => csv([["Note"], [message]], status);

/**
 * The Google Sheets feed: /api/sheet/inventory.csv and /api/sheet/sales.csv,
 * each with ?key=… (IMPORTDATA can't sign in, so the link itself is the secret).
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/sheet/[file]">) {
  await connection();
  const { file } = await ctx.params;
  if (file !== "inventory.csv" && file !== "sales.csv") return new Response("Not found", { status: 404 });
  if (!(await sheetTokenMatches(request.nextUrl.searchParams.get("key")))) return new Response("Not found", { status: 404 });

  const data = await loadShopData();
  if (!data.ok)
    return data.reason === "not-connected"
      ? note("Connect your Etsy shop in the back room's Settings first.")
      : note("Couldn't reach Etsy just now. The sheet will try again on its next refresh.", 502);

  if (file === "sales.csv") {
    if (!data.salesAllowed) return csv([SALES_HEADER, ["Reconnect Etsy in the back room's Settings to show sales (it needs permission to see your orders)."]]);
    return csv(salesTable(data.lines));
  }

  const { data: ours } = await serviceDb().from("items").select("etsy_listing_id, format").not("etsy_listing_id", "is", null);
  const formats = new Map<number, Format>();
  for (const r of ours ?? []) if (/^\d+$/.test(r.etsy_listing_id)) formats.set(Number(r.etsy_listing_id), r.format);
  return csv(inventoryTable(data.listings, data.lines, data.rules.costPerItemCents / 100, formats));
}
