"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export interface StockRow {
  id: number;
  title: string;
  state: string;
  quantity: number;
  priceCents: number;
  favorites: number;
  /** "2025-02-16", when it was first listed. */
  listed: string;
  thumb: string | null;
  editUrl: string;
  /** The back-room record it was made from, if any. */
  localId: string | null;
}

const STATES = [
  ["active", "Active"],
  ["draft", "Drafts"],
  ["sold_out", "Sold out"],
  ["expired", "Expired"],
  ["inactive", "Inactive"],
  ["all", "All"],
] as const;
type StateFilter = (typeof STATES)[number][0];

const SORTS = { newest: "Newest", oldest: "Oldest", priceHigh: "Price: high", priceLow: "Price: low", title: "A–Z" } as const;
type Sort = keyof typeof SORTS;

const BADGE: Record<string, string> = {
  active: "bg-teal/20 text-teal",
  draft: "bg-night-3 text-cream-dim",
  sold_out: "bg-tape/20 text-tape",
  expired: "bg-mustard/20 text-mustard",
  inactive: "bg-night-3 text-cream-dim",
};
const LABEL: Record<string, string> = { active: "Active", draft: "Draft", sold_out: "Sold out", expired: "Expired", inactive: "Inactive" };

const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** Everything in the Etsy shop, live: search, filter by state and sort. */
export function EtsyStockTable({ rows }: { rows: StockRow[] }) {
  const [state, setState] = useState<StateFilter>("active");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("newest");

  const counts = useMemo(
    () => Object.fromEntries(STATES.map(([s]) => [s, s === "all" ? rows.length : rows.filter((r) => r.state === s).length])),
    [rows],
  );

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const list = rows.filter(
      (r) => (state === "all" || r.state === state) && words.every((w) => r.title.toLowerCase().includes(w)),
    );
    const by: Record<Sort, (a: StockRow, b: StockRow) => number> = {
      newest: (a, b) => b.listed.localeCompare(a.listed),
      oldest: (a, b) => a.listed.localeCompare(b.listed),
      priceHigh: (a, b) => b.priceCents - a.priceCents,
      priceLow: (a, b) => a.priceCents - b.priceCents,
      title: (a, b) => a.title.localeCompare(b.title),
    };
    return [...list].sort(by[sort]);
  }, [rows, state, query, sort]);

  return (
    <div className="space-y-3">
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto" role="group" aria-label="Filter by Etsy status">
        {STATES.filter(([s]) => s === "active" || s === "all" || counts[s] > 0).map(([s, label]) => (
          <button
            key={s}
            onClick={() => setState(s)}
            aria-pressed={state === s}
            className={`shrink-0 rounded-full border px-3 py-0.5 font-crt text-lg uppercase ${state === s ? "border-mustard text-mustard" : "border-night-3 text-cream-dim"}`}
          >
            {label} ({counts[s]})
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search titles…"
          aria-label="Search titles"
          className="min-w-0 flex-1 rounded-md border border-night-3 bg-night-2 px-3 py-2 text-sm"
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
          aria-label="Sort"
          className="rounded-md border border-night-3 bg-night-2 px-2 py-2 text-sm"
        >
          {Object.entries(SORTS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
      </div>

      {shown.length === 0 ? (
        <p className="py-8 text-center text-cream-dim">{query ? "No titles match that search." : "Nothing here."}</p>
      ) : (
        <ul className="divide-y divide-night-3 rounded-lg border border-night-3 bg-night-2/60">
          {shown.map((r) => (
            <li key={r.id} className="flex items-center gap-3 p-3">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-sm bg-night-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.thumb && <img src={r.thumb} alt="" className="h-full w-full object-cover" loading="lazy" />}
              </div>
              <div className="min-w-0 flex-1">
                <a href={r.editUrl} target="_blank" rel="noreferrer" className="line-clamp-2 text-sm font-semibold hover:underline">
                  {r.title}
                </a>
                <p className="text-xs text-cream-dim">
                  {usd(r.priceCents)}
                  {r.state === "active" || r.state === "draft" ? ` · ${r.quantity} in stock` : ""}
                  {r.favorites > 0 ? ` · ♥ ${r.favorites}` : ""}
                  {r.listed ? ` · listed ${new Date(`${r.listed}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })}` : ""}
                  {r.localId && (
                    <>
                      {" · "}
                      <Link href={`/admin/listings/${r.localId}`} className="underline">photos here</Link>
                    </>
                  )}
                </p>
              </div>
              <span className={`shrink-0 rounded px-2 py-0.5 font-crt text-lg uppercase ${BADGE[r.state] ?? BADGE.inactive}`}>
                {LABEL[r.state] ?? r.state}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
