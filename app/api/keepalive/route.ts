import { connection } from "next/server";
import { touchConnection } from "@/lib/etsy-client";
import { serviceDb } from "@/lib/supabase/service";

/**
 * Called once a day by Vercel Cron (vercel.json). A database read keeps the free
 * Supabase project from pausing after a quiet week, and touching the Etsy
 * connection keeps it from lapsing after 90 days unused.
 */
export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Not found", { status: 404 });
  }
  const { error } = await serviceDb().from("shop_settings").select("id").eq("id", 1).maybeSingle();
  let etsy = "not connected";
  try {
    etsy = (await touchConnection()) ? "ok" : "not connected";
  } catch {
    etsy = "needs reconnecting";
  }
  return Response.json({ database: error ? "error" : "ok", etsy }, { status: error ? 500 : 200 });
}
