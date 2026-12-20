import Link from "next/link";
import { Suspense } from "react";
import { SlowMoversBoard, type BoardItem } from "@/components/admin/SlowMoversBoard";
import { requireAdmin } from "@/lib/admin";
import { autofillConfigured } from "@/lib/autofill";
import { etsyEditUrl } from "@/lib/etsy-client";
import { decodeEntities } from "@/lib/sheet";
import { loadShopData } from "@/lib/shop-data";
import { slowMovers } from "@/lib/stats";
import { serviceDb } from "@/lib/supabase/service";

// Claude reviews a batch of listings in one request from this page.
export const maxDuration = 120;

export default function SlowMoversPage() {
  return (
    <Suspense fallback={<p className="font-crt text-2xl text-cream-dim">TUNING IN TO ETSY…</p>}>
      <Board />
    </Suspense>
  );
}

async function Board() {
  await requireAdmin();
  const data = await loadShopData();
  if (!data.ok) {
    return (
      <p className="rounded-md border border-night-3 bg-night-2/60 p-4 text-sm">
        {data.reason === "not-connected" ? (
          <>
            Connect your Etsy shop in <Link href="/admin/settings" className="text-teal underline">Settings</Link> first.
          </>
        ) : (
          "Couldn't reach Etsy just now. Refresh in a minute."
        )}
      </p>
    );
  }
  const slow = slowMovers(data.listings, data.lines);
  const ids = slow.items.map((i) => i.listing.listing_id);
  const { data: rows } = ids.length
    ? await serviceDb().from("listing_suggestions").select("*").in("listing_id", ids)
    : { data: [] };
  const byId = new Map((rows ?? []).map((r) => [Number(r.listing_id), r]));

  const items: BoardItem[] = slow.items.map(({ listing: l, months }) => {
    const r = byId.get(l.listing_id);
    return {
      id: l.listing_id,
      title: decodeEntities(l.title),
      months,
      favorites: l.num_favorers ?? 0,
      priceCents: Math.round((l.price.amount / l.price.divisor) * 100),
      tags: (l.tags ?? []).map(decodeEntities),
      autoRenew: l.should_auto_renew !== false,
      editUrl: etsyEditUrl(l.listing_id),
      row: r
        ? { status: r.status, before: r.before, suggestion: r.suggestion, appliedFields: r.applied_fields ?? [], appliedAt: r.applied_at }
        : null,
    };
  });

  return <SlowMoversBoard items={items} yearlyRenewals={slow.yearlyRenewals} ready={autofillConfigured()} />;
}
