"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { disconnectEtsy, resetSheetLinks, saveListingRules } from "@/app/admin/actions";
import { guessTaxonomy } from "@/lib/etsy";
import type { EtsyConnection, ProcessingProfile, ShippingProfile, TaxonomyOption } from "@/lib/etsy-client";
import type { ListingRules } from "@/lib/rules";
import { FORMATS, FORMAT_LABEL, type Format } from "@/lib/types";

export interface EtsyOptions {
  shipping: ShippingProfile[];
  processing: ProcessingProfile[];
  taxonomy: TaxonomyOption[];
}

interface Props {
  initial: ListingRules;
  notice: string | null;
  claudeReady: boolean;
  etsy: { configured: boolean; connection: EtsyConnection | null; options: EtsyOptions | null; optionsError: string | null };
  /** Google Sheets feed links, or null if they couldn't be made. */
  sheet: { inventory: string; sales: string } | null;
}

function Formula({ label: name, url }: { label: string; url: string }) {
  const formula = `=IMPORTDATA("${url}")`;
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <p className={label}>{name}</p>
      <div className="flex gap-2">
        <input readOnly value={formula} onFocus={(e) => e.target.select()} className={`${field} font-mono text-xs`} aria-label={`${name} formula`} />
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(formula);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="shrink-0 rounded-md border border-night-3 px-3 text-sm hover:border-teal"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

const field = "w-full rounded-md border border-night-3 bg-night-2 px-3 py-2 text-cream focus:border-teal focus:outline-none";
const label = "mb-1 block text-xs uppercase tracking-wider text-cream-dim";
const section = "space-y-4 rounded-lg border border-night-3 bg-night-2/40 p-4";

export function SettingsForm({ initial, notice, claudeReady, etsy, sheet }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState<"saved" | "error" | "badSheet" | null>(null);
  const [rules, setRules] = useState<ListingRules>(() => {
    // Suggest Etsy categories the first time, from the shop's taxonomy.
    const tax = etsy.options?.taxonomy;
    if (!tax) return initial;
    const taxonomyId = { ...initial.etsy.taxonomyId };
    for (const f of FORMATS) taxonomyId[f] ??= guessTaxonomy(tax, f);
    return { ...initial, etsy: { ...initial.etsy, taxonomyId } };
  });

  const set = <K extends keyof ListingRules>(k: K, v: ListingRules[K]) => {
    setSaved(null);
    setRules((r) => ({ ...r, [k]: v }));
  };
  const [cost, setCost] = useState((initial.costPerItemCents / 100).toFixed(2));
  const [postage, setPostage] = useState((initial.postageCentsPerOrder / 100).toFixed(2));
  const [confirmReset, setConfirmReset] = useState(false);
  const setEtsy = (patch: Partial<ListingRules["etsy"]>) => set("etsy", { ...rules.etsy, ...patch });
  const num = (v: string) => (v ? Number(v) : null);

  function save() {
    start(async () => {
      const toCents = (v: string, fallback: number) => {
        const c = Math.round(Number(v.trim().replace(/^\$/, "")) * 100);
        return Number.isFinite(c) && c >= 0 ? c : fallback;
      };
      const next = {
        ...rules,
        costPerItemCents: toCents(cost, rules.costPerItemCents),
        postageCentsPerOrder: toCents(postage, rules.postageCentsPerOrder),
        sheetUrl: rules.sheetUrl.trim(),
      };
      if (next.sheetUrl && !/^https:\/\/docs\.google\.com\/spreadsheets\//.test(next.sheetUrl)) {
        setSaved("badSheet");
        return;
      }
      const res = await saveListingRules(next);
      setSaved(res.ok ? "saved" : "error");
    });
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {notice && <p className="rounded-md border border-teal/40 bg-teal/10 p-3 text-sm">{notice}</p>}

      <section className={section}>
        <div>
          <h2 className="font-display text-lg">How autofill writes your listings</h2>
          <p className="text-sm text-cream-dim">
            Claude reads your photos and follows these rules for the price, title and description. Write them the way you&apos;d explain them to a helper.
            {!claudeReady && <span className="mt-1 block text-mustard">Autofill is off until ANTHROPIC_API_KEY is added to the site&apos;s settings.</span>}
          </p>
        </div>
        <div>
          <label className={label} htmlFor="pricing">Pricing rules</label>
          <textarea id="pricing" rows={8} value={rules.pricing} onChange={(e) => set("pricing", e.target.value)} className={field} />
        </div>
        <div>
          <label className={label} htmlFor="titleStyle">Title style</label>
          <textarea id="titleStyle" rows={2} value={rules.titleStyle} onChange={(e) => set("titleStyle", e.target.value)} className={field} />
        </div>
        <div>
          <label className={label} htmlFor="descriptionStyle">Description style</label>
          <textarea id="descriptionStyle" rows={3} value={rules.descriptionStyle} onChange={(e) => set("descriptionStyle", e.target.value)} className={field} />
        </div>
        <div>
          <label className={label} htmlFor="footer">Always end Etsy descriptions with</label>
          <textarea id="footer" rows={3} value={rules.descriptionFooter} onChange={(e) => set("descriptionFooter", e.target.value)} className={field} />
          <p className="mt-1 text-xs text-cream-dim">Added word for word: shipping times, testing policy, returns.</p>
        </div>
      </section>

      <section className={section}>
        <h2 className="font-display text-lg">Etsy</h2>
        {!etsy.configured ? (
          <p className="text-sm text-cream-dim">
            To send listings to Etsy, create an app at etsy.com/developers, then add its keystring and shared secret to the site&apos;s settings as ETSY_KEYSTRING and ETSY_SHARED_SECRET. The README has the steps.
          </p>
        ) : !etsy.connection ? (
          <div className="space-y-2 text-sm">
            <p className="text-cream-dim">Connect your shop once. Etsy will ask you to approve access to your listings.</p>
            {/* A plain link, not <Link>: this route redirects off-site to Etsy's sign-in, so it must not be prefetched. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/etsy/connect" className="inline-block rounded-md bg-[#f1641e] px-4 py-2 font-display text-white hover:brightness-110">
              Connect Etsy shop
            </a>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <p className="flex-1">
                Connected to <strong>{etsy.connection.shopName ?? `shop ${etsy.connection.shopId}`}</strong>. Listings go to Etsy as drafts, and you publish them there.
              </p>
              <button
                type="button"
                disabled={pending}
                onClick={() => start(async () => { await disconnectEtsy(); router.refresh(); })}
                className="rounded border border-night-3 px-3 py-1.5 text-xs hover:border-tape"
              >
                Disconnect
              </button>
            </div>
            {etsy.connection.missingScopes.length > 0 && (
              <p className="rounded-md border border-mustard/40 bg-mustard/10 p-3 text-sm">
                Some features (the Google Sheet&apos;s sales tab, Shop setup) need more Etsy permissions than this connection has.{" "}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/api/etsy/connect" className="font-semibold text-mustard underline">Reconnect Etsy</a> and approve it once.
              </p>
            )}
            <p className="text-sm">
              <Link href="/admin/shop-setup" className="text-teal underline">Shop setup →</Link>{" "}
              <span className="text-cream-dim">shop sections and Media Mail shipping, reviewed before anything changes.</span>
            </p>
            {etsy.optionsError && <p className="rounded-md bg-tape/20 p-3 text-sm text-tape">{etsy.optionsError}</p>}
            {etsy.options && (
              <>
                <div>
                  <label className={label} htmlFor="processing">Processing time</label>
                  <select id="processing" value={rules.etsy.readinessStateId ?? ""} onChange={(e) => setEtsy({ readinessStateId: num(e.target.value) })} className={field}>
                    <option value="">Choose…</option>
                    {etsy.options.processing.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                  {etsy.options.processing.length === 0 && <p className="mt-1 text-xs text-mustard">Add a processing profile in Etsy (Shop Manager → Settings → Shipping settings) first.</p>}
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  {FORMATS.map((f: Format) => (
                    <fieldset key={f} className="space-y-2">
                      <legend className="font-crt text-xl text-mustard">{FORMAT_LABEL[f]}</legend>
                      <div>
                        <label className={label} htmlFor={`ship-${f}`}>Shipping profile</label>
                        <select
                          id={`ship-${f}`}
                          value={rules.etsy.shippingProfileId[f] ?? ""}
                          onChange={(e) => setEtsy({ shippingProfileId: { ...rules.etsy.shippingProfileId, [f]: num(e.target.value) } })}
                          className={field}
                        >
                          <option value="">Choose…</option>
                          {etsy.options!.shipping.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className={label} htmlFor={`tax-${f}`}>Etsy category</label>
                        <select
                          id={`tax-${f}`}
                          value={rules.etsy.taxonomyId[f] ?? ""}
                          onChange={(e) => setEtsy({ taxonomyId: { ...rules.etsy.taxonomyId, [f]: num(e.target.value) } })}
                          className={field}
                        >
                          <option value="">Choose…</option>
                          {etsy.options!.taxonomy.map((t) => <option key={t.id} value={t.id}>{t.path}</option>)}
                        </select>
                      </div>
                    </fieldset>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </section>

      <section className={section}>
        <div>
          <h2 className="font-display text-lg">Google Sheet</h2>
          <p className="text-sm text-cream-dim">
            A sheet of every Etsy listing and every sale that keeps itself up to date (Google refreshes it about once an hour). Buyers&apos; names and addresses are never included.
          </p>
        </div>
        <div className="grid max-w-md gap-4 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="cost">What each item costs you</label>
            <input id="cost" inputMode="decimal" value={cost} onChange={(e) => { setSaved(null); setCost(e.target.value); }} className={field} />
          </div>
          <div>
            <label className={label} htmlFor="postage">Average postage per order</label>
            <input id="postage" inputMode="decimal" value={postage} onChange={(e) => { setSaved(null); setPostage(e.target.value); }} className={field} />
          </div>
          <p className="text-xs text-cream-dim sm:col-span-2">Both are taken off each sale to estimate profit, in the sheet and on the dashboard. Save to apply.</p>
        </div>
        {sheet ? (
          <>
            <ol className="ml-5 list-decimal space-y-1 text-sm text-cream-dim">
              <li>Make a new Google Sheet. Name its first tab <b>Inventory</b> and add a second tab named <b>Sales</b>.</li>
              <li>Click cell A1 of each tab and paste its formula. If Google asks to allow access to outside data, click <b>Allow access</b>.</li>
              <li>Keep your own notes in columns to the right of the data, not inside it.</li>
            </ol>
            <div>
              <label className={label} htmlFor="sheetUrl">Your Google Sheet&apos;s address (for the dashboard button)</label>
              <input
                id="sheetUrl"
                type="url"
                placeholder="https://docs.google.com/spreadsheets/d/…"
                value={rules.sheetUrl}
                onChange={(e) => set("sheetUrl", e.target.value)}
                className={field}
              />
              <p className="mt-1 text-xs text-cream-dim">Copy it from your browser&apos;s address bar while the sheet is open.</p>
            </div>
            <Formula label="Inventory tab, cell A1" url={sheet.inventory} />
            <Formula label="Sales tab, cell A1" url={sheet.sales} />
            <p className="text-xs text-cream-dim">
              These links are private: anyone with one can see your listings and sales numbers, so only paste them into your own sheet.{" "}
              {confirmReset ? (
                <>
                  New links will stop the old ones working.{" "}
                  <button type="button" disabled={pending} onClick={() => start(async () => { await resetSheetLinks(); setConfirmReset(false); router.refresh(); })} className="text-tape underline">
                    Make new links
                  </button>{" "}
                  <button type="button" onClick={() => setConfirmReset(false)} className="underline">Cancel</button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirmReset(true)} className="underline">Shared one by mistake?</button>
              )}
            </p>
          </>
        ) : (
          <p className="text-sm text-tape">Couldn&apos;t make the sheet links. Has migration 0007 been run?</p>
        )}
      </section>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-md bg-pink px-5 py-2.5 font-display text-white hover:brightness-110 disabled:opacity-50">
          {pending ? "Saving…" : "Save settings"}
        </button>
        {saved === "saved" && <span className="text-sm text-teal">Saved.</span>}
        {saved === "error" && <span className="text-sm text-tape">Couldn&apos;t save. Try again in a moment.</span>}
        {saved === "badSheet" && <span className="text-sm text-tape">That sheet address should start with https://docs.google.com/spreadsheets/</span>}
      </div>
    </form>
  );
}
