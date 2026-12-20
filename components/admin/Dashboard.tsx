import Link from "next/link";
import { notDuplicates } from "@/app/admin/actions";
import { duplicatePairs, pairKey } from "@/lib/duplicates";
import { etsyEditUrl, getConnection } from "@/lib/etsy-client";
import { getDismissedDuplicates } from "@/lib/settings";
import { decodeEntities } from "@/lib/sheet";
import { loadShopData, type ShopData } from "@/lib/shop-data";
import { dashboardStats, slowMovers, type Period } from "@/lib/stats";
import { serviceDb } from "@/lib/supabase/service";

const usd = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
const usdWhole = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

const ETSY_ORDERS = "https://www.etsy.com/your/orders/sold";
const ETSY_DRAFTS = "https://www.etsy.com/your/shops/me/tools/listings/state:draft";

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-night-3 bg-night-2/60 p-3">
      <p className="text-xs uppercase tracking-wider text-cream-dim">{label}</p>
      <p className="mt-1 font-display text-2xl leading-tight text-cream">{value}</p>
      {note && <p className="mt-0.5 text-xs text-cream-dim">{note}</p>}
    </div>
  );
}

function PeriodTiles({ p, compare }: { p: Period; compare?: Period }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Tile label="Sales" value={usd(p.sales)} note={compare ? `Last month ${usdWhole(compare.sales)}` : "Items plus shipping"} />
      <Tile label="Orders" value={String(p.orders)} note={compare ? `Last month ${compare.orders}` : undefined} />
      <Tile label="Items sold" value={String(p.items)} />
      <Tile label="Est. profit" value={usd(p.profit)} note={compare ? `Last month ${usdWhole(compare.profit)}` : undefined} />
    </div>
  );
}

function Alert({ tone, icon, children }: { tone: "warn" | "good"; icon: string; children: React.ReactNode }) {
  const style = tone === "warn" ? "border-mustard/50 bg-mustard/10" : "border-teal/40 bg-teal/10";
  return (
    <li className={`flex items-center gap-3 rounded-md border p-3 text-sm ${style}`}>
      <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-full font-bold ${tone === "warn" ? "bg-mustard text-night" : "bg-teal text-night"}`}>
        {icon}
      </span>
      <span className="flex-1">{children}</span>
    </li>
  );
}

function SlowRow({ l, months }: { l: import("@/lib/sheet").EtsyListing; months: number }) {
  return (
    <li className="flex items-center gap-3 p-3 text-sm">
      <span className="w-12 shrink-0 text-cream-dim">{months} mo</span>
      <a href={etsyEditUrl(l.listing_id)} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate underline">
        {title(l.title)}
      </a>
      {(l.num_favorers ?? 0) > 0 && <span className="shrink-0 text-xs text-cream-dim">♥ {l.num_favorers}</span>}
      <span className="shrink-0 font-semibold">{usd(l.price.amount / l.price.divisor)}</span>
      {l.should_auto_renew === false && <span className="shrink-0 text-xs text-cream-dim">no renew</span>}
    </li>
  );
}

/** The back room's front page: the shop at a glance, live from Etsy. */
export async function Dashboard() {
  const [data, connection, dismissed, notSent] = await Promise.all([
    loadShopData(),
    getConnection().catch(() => null),
    getDismissedDuplicates().catch(() => new Set<string>()),
    serviceDb()
      .from("items")
      .select("id", { count: "exact", head: true })
      .eq("is_sample", false)
      .is("etsy_listing_id", null)
      .then((r) => r.count ?? 0),
  ]);
  return <DashboardView data={data} shopName={connection?.shopName ?? null} notSent={notSent} dismissed={[...dismissed]} now={new Date()} />;
}

const title = (t: string) => decodeEntities(t);

export function DashboardView({
  data,
  shopName,
  notSent,
  dismissed = [],
  now,
}: {
  data: ShopData;
  shopName: string | null;
  notSent: number;
  dismissed?: string[];
  now: Date;
}) {
  const sheetUrl = data.rules.sheetUrl;

  const header = (
    <div className="flex flex-wrap items-center gap-3">
      <div className="mr-auto">
        <h1 className="font-display text-2xl">Dashboard</h1>
        {shopName && <p className="text-xs text-cream-dim">Live from Etsy · {shopName}</p>}
      </div>
      <Link href="/admin/listings/new" className="rounded-md bg-pink px-4 py-2 font-display text-white hover:brightness-110">
        + New listing
      </Link>
      {sheetUrl ? (
        <a href={sheetUrl} target="_blank" rel="noreferrer" className="rounded-md border border-night-3 px-4 py-2 hover:border-teal">
          Google Sheet ↗
        </a>
      ) : (
        <Link href="/admin/settings" className="rounded-md border border-dashed border-night-3 px-4 py-2 text-sm text-cream-dim hover:border-teal">
          Link your Google Sheet
        </Link>
      )}
    </div>
  );

  if (!data.ok) {
    return (
      <div className="space-y-6">
        {header}
        <p className="rounded-md border border-night-3 bg-night-2/60 p-4 text-sm">
          {data.reason === "not-connected" ? (
            <>
              Connect your Etsy shop in <Link href="/admin/settings" className="text-teal underline">Settings</Link> to see your numbers here.
            </>
          ) : (
            "Couldn't reach Etsy just now. Refresh in a minute."
          )}
        </p>
      </div>
    );
  }

  const s = dashboardStats(data.listings, data.lines, now);
  const monthName = now.toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const hidden = new Set(dismissed);
  const dups = duplicatePairs(data.listings).filter(([a, b]) => !hidden.has(pairKey(a.listing_id, b.listing_id)));
  const slow = slowMovers(data.listings, data.lines, now);

  return (
    <div className="space-y-7">
      {header}

      <section aria-label="Needs attention">
        <ul className="space-y-2">
          {!data.salesAllowed && (
            <Alert tone="warn" icon="!">
              Sales are hidden until Etsy lets this site see your orders.{" "}
              <Link href="/admin/settings" className="font-semibold underline">Reconnect Etsy in Settings</Link>
            </Alert>
          )}
          {s.toShip > 0 && (
            <Alert tone="warn" icon="!">
              <b>{s.toShip} {s.toShip === 1 ? "order" : "orders"} to ship.</b>{" "}
              <a href={ETSY_ORDERS} target="_blank" rel="noreferrer" className="underline">Open Etsy orders ↗</a>
            </Alert>
          )}
          {s.etsyDrafts > 0 && (
            <Alert tone="warn" icon="!">
              {s.etsyDrafts} {s.etsyDrafts === 1 ? "draft is" : "drafts are"} waiting to be published on Etsy.{" "}
              <a href={ETSY_DRAFTS} target="_blank" rel="noreferrer" className="underline">Review drafts ↗</a>
            </Alert>
          )}
          {notSent > 0 && (
            <Alert tone="warn" icon="!">
              {notSent} {notSent === 1 ? "item is" : "items are"} saved here but not sent to Etsy yet.{" "}
              <Link href="/admin/listings" className="underline">See listings</Link>
            </Alert>
          )}
          {dups.length > 0 && (
            <Alert tone="warn" icon="!">
              {dups.length === 1 ? "1 pair of listings looks" : `${dups.length} pairs of listings look`} like the same item.{" "}
              <a href="#duplicates" className="underline">Check them</a>
            </Alert>
          )}
          {data.salesAllowed && s.toShip === 0 && s.etsyDrafts === 0 && notSent === 0 && dups.length === 0 && (
            <Alert tone="good" icon="✓">All caught up: every order is shipped and nothing is waiting.</Alert>
          )}
        </ul>
      </section>

      {data.salesAllowed && (
        <>
          <section className="space-y-2">
            <h2 className="font-crt text-2xl text-mustard">{monthName.toUpperCase()} SO FAR</h2>
            <PeriodTiles p={s.month} compare={s.lastMonth} />
          </section>
          <section className="space-y-2">
            <h2 className="font-crt text-2xl text-mustard">ALL TIME</h2>
            <PeriodTiles p={s.allTime} />
          </section>
        </>
      )}

      <section className="space-y-2">
        <h2 className="font-crt text-2xl text-mustard">INVENTORY</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Tile label="Active listings" value={String(s.active)} />
          <Tile label="Stock value" value={usdWhole(s.stockValue)} note="At asking price" />
          <Tile label="Sold out" value={String(s.soldOut)} />
          <Tile label={`Listed in ${monthName}`} value={String(s.listedThisMonth)} />
        </div>
      </section>

      {dups.length > 0 && (
        <section id="duplicates" className="scroll-mt-4 space-y-2">
          <h2 className="font-crt text-2xl text-mustard">POSSIBLE DUPLICATES</h2>
          <p className="text-sm text-cream-dim">
            These look like the same item listed twice. If they&apos;re the same edition, keep one and raise its quantity in Etsy. If
            they&apos;re different editions, tap &ldquo;Not the same&rdquo;.
          </p>
          <ul className="space-y-2">
            {dups.map(([a, b]) => (
              <li key={pairKey(a.listing_id, b.listing_id)} className="rounded-lg border border-night-3 bg-night-2/60 p-3 text-sm">
                {[a, b].map((l) => (
                  <p key={l.listing_id} className="truncate">
                    <a href={etsyEditUrl(l.listing_id)} target="_blank" rel="noreferrer" className="underline">{title(l.title)}</a>
                    <span className="text-cream-dim"> · {usd(l.price.amount / l.price.divisor)}{l.state === "draft" ? " · draft" : ""}</span>
                  </p>
                ))}
                <form action={notDuplicates.bind(null, a.listing_id, b.listing_id)} className="mt-2">
                  <button type="submit" className="rounded border border-night-3 px-3 py-1 text-xs hover:border-teal">Not the same</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {slow.items.length > 0 && (
        <section id="slow" className="scroll-mt-4 space-y-2">
          <h2 className="font-crt text-2xl text-mustard">SLOW MOVERS</h2>
          <p className="text-sm">
            <b>{slow.items.length} {slow.items.length === 1 ? "listing hasn't" : "listings haven't"} sold in 6+ months.</b>{" "}
            {slow.yearlyRenewals > 0 && (
              <>Auto-renewing {slow.items.length === 1 ? "it" : "them"} costs about {usd(slow.yearlyRenewals)} a year. </>
            )}
            <span className="text-cream-dim">
              Lower the price to move it, or turn off auto-renew in Etsy so it expires instead of renewing.
            </span>
          </p>
          <Link href="/admin/slow-movers" className="inline-block rounded-md bg-teal px-4 py-2 font-display text-night hover:brightness-110">
            ✨ Get suggestions to help these sell
          </Link>
          <ul className="divide-y divide-night-3 rounded-lg border border-night-3 bg-night-2/60">
            {slow.items.slice(0, 8).map(({ listing: l, months }) => (
              <SlowRow key={l.listing_id} l={l} months={months} />
            ))}
          </ul>
          {slow.items.length > 8 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-teal underline">Show all {slow.items.length}</summary>
              <ul className="mt-2 divide-y divide-night-3 rounded-lg border border-night-3 bg-night-2/60">
                {slow.items.slice(8).map(({ listing: l, months }) => (
                  <SlowRow key={l.listing_id} l={l} months={months} />
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      {data.salesAllowed && s.recent.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-crt text-2xl text-mustard">RECENT SALES</h2>
          <ul className="divide-y divide-night-3 rounded-lg border border-night-3 bg-night-2/60">
            {s.recent.map((l) => (
              <li key={`${l.order}-${l.listingId}-${l.item}`} className="flex items-center gap-3 p-3 text-sm">
                <span className="w-14 shrink-0 text-cream-dim">{shortDate(l.orderDate)}</span>
                <span className="min-w-0 flex-1 truncate">{l.item}</span>
                {/canceled|refunded/i.test(l.status) ? (
                  <span className="shrink-0 text-xs text-cream-dim">{l.status}</span>
                ) : (
                  <span className="shrink-0 font-semibold">{usd(l.itemTotal + l.shipping)}</span>
                )}
              </li>
            ))}
          </ul>
          {sheetUrl && (
            <a href={sheetUrl} target="_blank" rel="noreferrer" className="inline-block text-sm text-teal underline">
              Full history in your Google Sheet ↗
            </a>
          )}
        </section>
      )}

      <p className="text-xs text-cream-dim">
        Profit is an estimate: sales minus Etsy&apos;s standard fees, {usd(data.rules.costPerItemCents / 100)} per item and{" "}
        {usd(data.rules.postageCentsPerOrder / 100)} postage per order. Change these in{" "}
        <Link href="/admin/settings" className="underline">Settings</Link>.
      </p>
    </div>
  );
}
