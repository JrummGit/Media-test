import Link from "next/link";
import { Suspense } from "react";
import { ApplyButton } from "@/components/admin/ApplyButton";
import { requireAdmin } from "@/lib/admin";
import { etsyConfigured, getConnection, listAllListings, listShippingProfilesFull, listShopSections, listUsCarriers } from "@/lib/etsy-client";
import { planSections, planShipping, SECTIONS } from "@/lib/shop-plan";
import { applySections, applyShipping } from "./actions";

// Filing ~75 listings one Etsy call at a time takes a while.
export const maxDuration = 120;

export default function ShopSetupPage() {
  return (
    <Suspense fallback={<p className="font-crt text-2xl text-cream-dim">TUNING IN TO ETSY…</p>}>
      <Setup />
    </Suspense>
  );
}

const usd = (n: number) => `$${n.toFixed(2)}`;
const h2 = "font-crt text-2xl text-mustard";
const card = "rounded-lg border border-night-3 bg-night-2/60 p-3 text-sm";

async function Setup() {
  await requireAdmin();
  const connection = etsyConfigured() ? await getConnection() : null;
  if (!connection) {
    return (
      <p className={card}>
        Connect your Etsy shop in <Link href="/admin/settings" className="text-teal underline">Settings</Link> first.
      </p>
    );
  }
  const canWrite = !connection.missingScopes.includes("shops_w");
  let data;
  try {
    const [listings, sections, profiles, carriers] = await Promise.all([
      listAllListings(),
      listShopSections(),
      listShippingProfilesFull(),
      listUsCarriers(),
    ]);
    data = { sections: planSections(listings, sections), shipping: planShipping(profiles, carriers) };
  } catch {
    return <p className={card}>Couldn&apos;t reach Etsy just now. Refresh in a minute.</p>;
  }
  const { sections, shipping } = data;
  const movesBySection = new Map<string, string[]>();
  for (const m of sections.moves) movesBySection.set(m.section, [...(movesBySection.get(m.section) ?? []), m.title]);
  const shippingChanges = shipping.filter((p) => p.change);

  return (
    <div className="space-y-7">
      <div>
        <Link href="/admin/settings" className="text-sm text-cream-dim hover:text-teal">← Settings</Link>
        <h1 className="font-display text-2xl">Shop setup</h1>
        <p className="text-sm text-cream-dim">
          Read live from Etsy. Nothing changes until you tap Apply. Each step re-checks Etsy first, so it&apos;s safe to run again.
        </p>
      </div>

      {!canWrite && (
        <p className="rounded-md border border-mustard/50 bg-mustard/10 p-3 text-sm">
          Changing sections and shipping needs one more Etsy permission.{" "}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/api/etsy/connect" className="font-semibold text-mustard underline">Reconnect Etsy</a> and approve it, then come back.
        </p>
      )}

      <section className="space-y-3">
        <h2 className={h2}>1. SHOP SECTIONS</h2>
        <ul className="space-y-2">
          {SECTIONS.filter((s) => sections.counts[s.title] > 0).map((s) => {
            const moving = movesBySection.get(s.title) ?? [];
            return (
              <li key={s.title} className={card}>
                <p className="font-semibold">
                  {s.title} <span className="font-normal text-cream-dim">· {sections.counts[s.title]} listings</span>
                  {sections.create.includes(s.title) && <span className="ml-2 rounded bg-teal/20 px-1.5 text-xs text-teal">new</span>}
                </p>
                {moving.length > 0 ? (
                  <details className="mt-1">
                    <summary className="cursor-pointer text-xs text-cream-dim">{moving.length} to file here</summary>
                    <ul className="mt-1 list-disc pl-5 text-xs text-cream-dim">
                      {moving.map((t) => <li key={t} className="truncate">{t}</li>)}
                    </ul>
                  </details>
                ) : (
                  <p className="text-xs text-cream-dim">All already filed.</p>
                )}
              </li>
            );
          })}
        </ul>
        {sections.unsectioned.length > 0 ? (
          <div className={card}>
            <p className="font-semibold">Left unsectioned ({sections.unsectioned.length})</p>
            <ul className="mt-1 list-disc pl-5 text-xs text-cream-dim">
              {sections.unsectioned.map((u) => <li key={u.listingId}>{u.title}</li>)}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-cream-dim">Every active listing fits a section.</p>
        )}
        <ApplyButton
          action={applySections}
          disabled={!canWrite || (sections.create.length === 0 && sections.moves.length === 0)}
          label={`Apply: create ${sections.create.length} sections, file ${sections.moves.length} listings`}
          doneLabel="Sections are up to date"
        />
      </section>

      <section className="space-y-3">
        <h2 className={h2}>2. US SHIPPING: MEDIA MAIL</h2>
        <ul className="space-y-2">
          {shipping.map((p) => (
            <li key={p.profileId} className={card}>
              <p className="font-semibold">{p.profileTitle}</p>
              {p.change ? (
                <>
                  <p>
                    Now: {p.change.before.service}, {usd(p.change.before.primary)} + {usd(p.change.before.secondary)} each extra
                  </p>
                  <p>
                    New standard: <b>USPS Media Mail, $4.50 + $1.00 each extra</b>
                  </p>
                  {p.change.upgrade && (
                    <p>
                      Upgrade: <b>{p.change.upgrade.name}</b> for +{usd(p.change.upgrade.price)} (+{usd(p.change.upgrade.secondaryPrice)} each extra), so
                      it still costs the buyer {usd(p.change.before.primary)} in total, as today.
                    </p>
                  )}
                  {p.note && <p className="text-xs text-mustard">{p.note}</p>}
                </>
              ) : (
                <p className="text-cream-dim">{p.note}</p>
              )}
            </li>
          ))}
        </ul>
        <ApplyButton
          action={applyShipping}
          disabled={!canWrite || shippingChanges.length === 0}
          label={`Apply: switch ${shippingChanges.length} ${shippingChanges.length === 1 ? "profile" : "profiles"} to Media Mail`}
          doneLabel="Shipping is up to date"
        />
      </section>

      <section className="space-y-3">
        <h2 className={h2}>3 &amp; 4. DO THESE IN ETSY</h2>
        <p className="text-sm text-cream-dim">Etsy&apos;s API can&apos;t set these, so they&apos;re done in Shop Manager.</p>
        <div className={card}>
          <p className="font-semibold">Free US shipping on orders of $35+</p>
          <p className="text-cream-dim">
            Shop Manager → Settings → Shipping settings → Free shipping guarantee (or &ldquo;Offer free shipping on orders over…&rdquo;). Set the
            threshold to $35 for the United States.
          </p>
        </div>
        <div className={card}>
          <p className="font-semibold">15% off orders of $25+</p>
          <p className="text-cream-dim">
            Shop Manager → Marketing → Sales and discounts → New special offer → Run a sale. Choose 15% off, minimum order total $25, all
            listings, and pick the dates.
          </p>
        </div>
      </section>
    </div>
  );
}
