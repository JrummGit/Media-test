import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { normalizeRules, type ListingRules } from "@/lib/rules";
import { serviceDb } from "@/lib/supabase/service";

export async function getRules(): Promise<ListingRules> {
  const { data } = await serviceDb().from("shop_settings").select("rules").eq("id", 1).maybeSingle();
  return normalizeRules(data?.rules);
}

export async function saveRules(rules: ListingRules): Promise<boolean> {
  const { error } = await serviceDb()
    .from("shop_settings")
    .upsert({ id: 1, rules: normalizeRules(rules), updated_at: new Date().toISOString() });
  return !error;
}

/** The secret in the Google Sheets feed links. Made the first time Settings is opened. */
export async function getSheetToken(): Promise<string | null> {
  const db = serviceDb();
  const { data } = await db.from("shop_settings").select("sheet_token").eq("id", 1).maybeSingle();
  if (data?.sheet_token) return data.sheet_token;
  return rotateSheetToken();
}

/** A new secret: the old feed links stop working. */
export async function rotateSheetToken(): Promise<string | null> {
  const token = randomBytes(24).toString("base64url");
  const { data } = await serviceDb().from("shop_settings").select("id").eq("id", 1).maybeSingle();
  const { error } = data
    ? await serviceDb().from("shop_settings").update({ sheet_token: token }).eq("id", 1)
    : await serviceDb().from("shop_settings").insert({ id: 1, rules: {}, sheet_token: token });
  return error ? null : token;
}

export async function sheetTokenMatches(given: string | null): Promise<boolean> {
  if (!given) return false;
  const { data } = await serviceDb().from("shop_settings").select("sheet_token").eq("id", 1).maybeSingle();
  const want = data?.sheet_token;
  if (!want || want.length !== given.length) return false;
  return timingSafeEqual(Buffer.from(want), Buffer.from(given));
}

/** Listing pairs marked "not the same item" on the dashboard. */
export async function getDismissedDuplicates(): Promise<Set<string>> {
  const { data } = await serviceDb().from("shop_settings").select("dismissed_duplicates").eq("id", 1).maybeSingle();
  return new Set<string>(data?.dismissed_duplicates ?? []);
}

export async function dismissDuplicate(key: string): Promise<boolean> {
  if (!/^\d+-\d+$/.test(key)) return false;
  const current = await getDismissedDuplicates();
  current.add(key);
  const { error } = await serviceDb()
    .from("shop_settings")
    .upsert({ id: 1, dismissed_duplicates: [...current].slice(-500) });
  return !error;
}
