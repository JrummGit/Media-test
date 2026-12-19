import "server-only";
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
