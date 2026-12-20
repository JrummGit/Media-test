import Link from "next/link";
import { Suspense } from "react";
import { EtsyStockTable, type StockRow } from "@/components/admin/EtsyStockTable";
import { ListingsTable } from "@/components/admin/ListingsTable";
import { requireAdmin } from "@/lib/admin";
import { listAllItems, type AdminItem } from "@/lib/admin-data";
import { etsyConfigured, etsyEditUrl, getConnection, listAllListings } from "@/lib/etsy-client";
import { etsyOnly } from "@/lib/mode";
import { decodeEntities, type EtsyListing } from "@/lib/sheet";

// In Etsy-only mode this reads the whole shop from Etsy.
export const maxDuration = 60;

export default function ListingsPage() {
  return (
    <Suspense fallback={<p className="font-crt text-2xl text-cream-dim">LOADING STOCKROOM…</p>}>
      <Listings />
    </Suspense>
  );
}

const onEtsy = (i: AdminItem) => Boolean(i.etsyListingId && /^\d+$/.test(i.etsyListingId));
const usdWhole = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

async function loadEtsy(): Promise<EtsyListing[] | "not-connected" | "down"> {
  if (!etsyConfigured() || !(await getConnection())) return "not-connected";
  try {
    return await listAllListings({ images: true });
  } catch {
    return "down";
  }
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-night-3 bg-night-2/60 p-3">
      <p className="text-xs uppercase tracking-wider text-cream-dim">{label}</p>
      <p className="mt-1 font-display text-2xl leading-tight text-cream">{value}</p>
      {note && <p className="mt-0.5 text-xs text-cream-dim">{note}</p>}
    </div>
  );
}

async function Listings() {
  await requireAdmin();
  if (!etsyOnly()) return <ListingsTable items={await listAllItems()} etsyOnly={false} />;

  const [items, etsy] = await Promise.all([listAllItems(), loadEtsy()]);
  const notSent = items.filter((i) => !onEtsy(i) && (i.status === "active" || i.status === "draft"));
  const localByEtsyId = new Map(items.filter(onEtsy).map((i) => [Number(i.etsyListingId), i.id]));

  let shop: React.ReactNode;
  if (etsy === "not-connected") {
    shop = (
      <p className="rounded-md border border-night-3 bg-night-2/60 p-4 text-sm">
        Connect your Etsy shop in <Link href="/admin/settings" className="text-teal underline">Settings</Link> to see your stock here.
      </p>
    );
  } else if (etsy === "down") {
    shop = <p className="rounded-md border border-night-3 bg-night-2/60 p-4 text-sm">Couldn&apos;t reach Etsy just now. Refresh in a minute.</p>;
  } else {
    const active = etsy.filter((l) => l.state === "active");
    const units = active.reduce((n, l) => n + l.quantity, 0);
    const value = active.reduce((n, l) => n + (l.price.amount / l.price.divisor) * l.quantity, 0);
    const rows: StockRow[] = etsy.map((l) => {
      const ts = l.original_creation_timestamp ?? l.created_timestamp;
      const img = [...(l.images ?? [])].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))[0];
      return {
        id: l.listing_id,
        title: decodeEntities(l.title),
        state: l.state,
        quantity: l.quantity,
        priceCents: Math.round((l.price.amount / l.price.divisor) * 100),
        favorites: l.num_favorers ?? 0,
        listed: ts ? new Date(ts * 1000).toISOString().slice(0, 10) : "",
        thumb: img?.url_170x135 ?? img?.url_75x75 ?? null,
        editUrl: etsyEditUrl(l.listing_id),
        localId: localByEtsyId.get(l.listing_id) ?? null,
      };
    });
    shop = (
      <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Tile label="In stock" value={String(units)} note={`${active.length} active ${active.length === 1 ? "listing" : "listings"}`} />
          <Tile label="Stock value" value={usdWhole(value)} note="At asking price" />
          <Tile label="Drafts" value={String(etsy.filter((l) => l.state === "draft").length)} />
          <Tile label="Sold out" value={String(etsy.filter((l) => l.state === "sold_out").length)} />
        </div>
        <EtsyStockTable rows={rows} />
      </>
    );
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h1 className="font-display text-2xl">Listings</h1>
          <p className="text-xs text-cream-dim">Live from Etsy every time you open this page.</p>
        </div>
        <Link href="/admin/listings/new" className="rounded-md bg-pink px-4 py-2 font-display text-white hover:brightness-110">
          + New listing
        </Link>
      </div>

      {notSent.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-crt text-2xl text-mustard">SAVED HERE, NOT ON ETSY YET ({notSent.length})</h2>
          <ListingsTable items={notSent} etsyOnly embedded />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-crt text-2xl text-mustard">YOUR ETSY SHOP</h2>
        {shop}
      </section>
    </div>
  );
}
