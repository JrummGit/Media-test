"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { applyUpdate, dismissUpdate, suggestUpdates, undoUpdate } from "@/app/admin/slow-movers/actions";
import { BATCH, hasChanges, type Field, type ListingSnapshot, type Suggestion } from "@/lib/refresh-shape";

export interface BoardItem {
  id: number;
  title: string;
  months: number;
  favorites: number;
  priceCents: number;
  tags: string[];
  autoRenew: boolean;
  editUrl: string;
  row: { status: string; before: ListingSnapshot; suggestion: Suggestion; appliedFields: Field[]; appliedAt: string | null } | null;
}

const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const FIELD_LABEL: Record<Field, string> = { price: "price", title: "title", tags: "tags", autoRenew: "auto-renew" };

function offered(s: Suggestion): Field[] {
  return [
    ...(s.priceCents ? (["price"] as const) : []),
    ...(s.title ? (["title"] as const) : []),
    ...(s.tags ? (["tags"] as const) : []),
    ...(s.turnOffAutoRenew ? (["autoRenew"] as const) : []),
  ];
}

export function SlowMoversBoard({ items, yearlyRenewals, ready }: { items: BoardItem[]; yearlyRenewals: number; ready: boolean }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [checks, setChecks] = useState<Record<number, Field[]>>({});
  const [busy, setBusy] = useState<Record<number, boolean>>({});
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [note, setNote] = useState<string | null>(null);
  const [asking, startAsk] = useTransition();
  const [applyingAll, startApplyAll] = useTransition();

  const open = items.filter((i) => !i.row || i.row.status === "dismissed" || i.row.status === "undone");
  const pending = items.filter((i) => i.row?.status === "pending" && hasChanges(i.row.suggestion));
  const checked = (i: BoardItem) => checks[i.id] ?? (i.row ? offered(i.row.suggestion) : []);

  function toggleSelect(id: number) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else if (next.size < BATCH) next.add(id);
      return next;
    });
  }

  function ask() {
    setNote(null);
    startAsk(async () => {
      const res = await suggestUpdates([...selected]);
      if (res.ok) setSelected(new Set());
      setNote(
        res.error
          ? res.failed
            ? `${res.failed} couldn't be reviewed: ${res.error}`
            : res.error
          : "Suggestions are ready below. Tick the changes you want, then apply them.",
      );
      router.refresh();
    });
  }

  async function apply(i: BoardItem) {
    setBusy((b) => ({ ...b, [i.id]: true }));
    setErrors((e) => ({ ...e, [i.id]: "" }));
    const res = await applyUpdate(i.id, checked(i));
    if (res.error) setErrors((e) => ({ ...e, [i.id]: res.error! }));
    setBusy((b) => ({ ...b, [i.id]: false }));
    router.refresh();
  }

  async function run(i: BoardItem, action: (id: number) => Promise<unknown>) {
    setBusy((b) => ({ ...b, [i.id]: true }));
    const res = (await action(i.id)) as { error?: string } | undefined;
    if (res?.error) setErrors((e) => ({ ...e, [i.id]: res.error! }));
    setBusy((b) => ({ ...b, [i.id]: false }));
    router.refresh();
  }

  function applyAll() {
    startApplyAll(async () => {
      for (const i of pending) if (checked(i).length) await apply(i);
    });
  }

  const pickOldest = () => setSelected(new Set(open.slice(0, BATCH).map((i) => i.id)));

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="text-sm text-cream-dim hover:text-teal">← Dashboard</Link>
        <h1 className="font-display text-2xl">Slow movers</h1>
        <p className="text-sm text-cream-dim">
          {items.length} active {items.length === 1 ? "listing hasn't" : "listings haven't"} sold in 6+ months
          {yearlyRenewals > 0 ? `; renewing them costs about $${yearlyRenewals.toFixed(2)} a year` : ""}. Pick up to {BATCH}, and Claude
          suggests a new price, title and tags for each. Nothing changes on Etsy until you apply it, and every change can be undone.
        </p>
      </div>

      {!ready && <p className="rounded-md border border-mustard/50 bg-mustard/10 p-3 text-sm">Suggestions need a Claude API key (ANTHROPIC_API_KEY).</p>}

      {note && <p className="rounded-md border border-teal/40 bg-teal/10 p-3 text-sm">{note}</p>}

      {pending.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="mr-auto font-crt text-2xl text-mustard">READY TO REVIEW ({pending.length})</h2>
            <button
              type="button"
              onClick={applyAll}
              disabled={applyingAll}
              className="rounded-md bg-pink px-4 py-2 font-display text-white hover:brightness-110 disabled:opacity-50"
            >
              {applyingAll ? "Updating Etsy…" : "Apply all ticked changes"}
            </button>
          </div>
          <ul className="space-y-3">
            {pending.map((i) => (
              <li key={i.id} className="space-y-3 rounded-lg border border-night-3 bg-night-2/60 p-3 text-sm">
                <Header i={i} />
                {i.row!.suggestion.why && <p className="text-cream-dim">{i.row!.suggestion.why}</p>}
                <Changes
                  i={i}
                  checked={checked(i)}
                  onToggle={(f) =>
                    setChecks((c) => {
                      const now = checked(i);
                      return { ...c, [i.id]: now.includes(f) ? now.filter((x) => x !== f) : [...now, f] };
                    })
                  }
                />
                {errors[i.id] && <p className="text-tape">{errors[i.id]}</p>}
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => apply(i)}
                    disabled={busy[i.id] || applyingAll || !checked(i).length}
                    className="rounded-md bg-teal px-4 py-2 font-display text-night hover:brightness-110 disabled:opacity-50"
                  >
                    {busy[i.id] ? "Updating…" : "Apply to Etsy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => run(i, dismissUpdate)}
                    disabled={busy[i.id] || applyingAll}
                    className="rounded-md border border-night-3 px-4 py-2 hover:border-teal disabled:opacity-50"
                  >
                    Skip
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {items.some((i) => i.row?.status === "pending" && !hasChanges(i.row.suggestion)) && (
        <section className="space-y-2">
          <h2 className="font-crt text-2xl text-mustard">FINE AS THEY ARE</h2>
          <ul className="space-y-2">
            {items
              .filter((i) => i.row?.status === "pending" && !hasChanges(i.row.suggestion))
              .map((i) => (
                <li key={i.id} className="rounded-lg border border-night-3 bg-night-2/60 p-3 text-sm">
                  <Header i={i} />
                  <p className="mt-1 text-cream-dim">{i.row!.suggestion.why || "Claude would leave this one as it is."}</p>
                  <button type="button" onClick={() => run(i, dismissUpdate)} className="mt-2 text-xs text-teal underline">
                    OK, clear it
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      {items.some((i) => i.row?.status === "applied") && (
        <section className="space-y-2">
          <h2 className="font-crt text-2xl text-mustard">UPDATED ON ETSY</h2>
          <ul className="space-y-2">
            {items
              .filter((i) => i.row?.status === "applied")
              .map((i) => (
                <li key={i.id} className="rounded-lg border border-night-3 bg-night-2/60 p-3 text-sm">
                  <Header i={i} />
                  <p className="mt-1 text-cream-dim">
                    Changed {i.row!.appliedFields.map((f) => FIELD_LABEL[f]).join(", ")}
                    {i.row!.appliedAt ? ` on ${new Date(i.row!.appliedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}.
                  </p>
                  {errors[i.id] && <p className="text-tape">{errors[i.id]}</p>}
                  <button
                    type="button"
                    onClick={() => run(i, undoUpdate)}
                    disabled={busy[i.id]}
                    className="mt-2 rounded border border-night-3 px-3 py-1 text-xs hover:border-teal disabled:opacity-50"
                  >
                    {busy[i.id] ? "Undoing…" : "Undo"}
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      {open.length > 0 && (
        <section className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="mr-auto font-crt text-2xl text-mustard">PICK LISTINGS TO REVIEW</h2>
            <button type="button" onClick={pickOldest} className="text-sm text-teal underline">
              Pick the {Math.min(BATCH, open.length)} oldest
            </button>
            <button
              type="button"
              onClick={ask}
              disabled={!ready || asking || selected.size === 0}
              className="rounded-md bg-teal px-4 py-2 font-display text-night hover:brightness-110 disabled:opacity-50"
            >
              {asking ? `Reviewing ${selected.size}… about a minute` : `✨ Suggest updates (${selected.size})`}
            </button>
          </div>
          <ul className="divide-y divide-night-3 rounded-lg border border-night-3 bg-night-2/60">
            {open.map((i) => (
              <li key={i.id}>
                <label className="flex cursor-pointer items-center gap-3 p-3 text-sm">
                  <input
                    type="checkbox"
                    checked={selected.has(i.id)}
                    onChange={() => toggleSelect(i.id)}
                    disabled={!selected.has(i.id) && selected.size >= BATCH}
                    className="h-4 w-4 accent-teal"
                  />
                  <span className="w-12 shrink-0 text-cream-dim">{i.months} mo</span>
                  <span className="min-w-0 flex-1 truncate">{i.title}</span>
                  {i.favorites > 0 && <span className="shrink-0 text-xs text-cream-dim">♥ {i.favorites}</span>}
                  <span className="shrink-0 font-semibold">{usd(i.priceCents)}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Header({ i }: { i: BoardItem }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <a href={i.editUrl} target="_blank" rel="noreferrer" className="font-semibold underline">{i.title}</a>
      <span className="text-xs text-cream-dim">
        {i.months} months · {i.favorites > 0 ? `♥ ${i.favorites}` : "no favorites"} · {usd(i.priceCents)}
      </span>
    </p>
  );
}

function Changes({ i, checked, onToggle }: { i: BoardItem; checked: Field[]; onToggle: (f: Field) => void }) {
  const s = i.row!.suggestion;
  const before = i.row!.before;
  const box = (f: Field) => (
    <input type="checkbox" checked={checked.includes(f)} onChange={() => onToggle(f)} className="mt-1 h-4 w-4 shrink-0 accent-teal" />
  );
  const removed = s.tags ? before.tags.filter((t) => !s.tags!.some((n) => n.toLowerCase() === t.toLowerCase())) : [];
  const added = s.tags ? s.tags.filter((t) => !before.tags.some((o) => o.toLowerCase() === t.toLowerCase())) : [];
  return (
    <div className="space-y-2">
      {s.priceCents && (
        <label className="flex gap-2">
          {box("price")}
          <span>
            <b>Price:</b> <s className="text-cream-dim">{usd(before.priceCents)}</s> → <b>{usd(s.priceCents)}</b>
            {s.priceReasoning && <span className="block text-xs text-cream-dim">{s.priceReasoning}</span>}
          </span>
        </label>
      )}
      {s.title && (
        <label className="flex gap-2">
          {box("title")}
          <span className="min-w-0">
            <b>Title:</b>
            <span className="block text-xs text-cream-dim line-through">{before.title}</span>
            <span className="block">{s.title}</span>
          </span>
        </label>
      )}
      {s.tags && (
        <label className="flex gap-2">
          {box("tags")}
          <span className="min-w-0">
            <b>Tags:</b> {added.length} new, {removed.length} removed ({s.tags.length} of 13 used)
            <span className="mt-1 flex flex-wrap gap-1 text-xs">
              {added.map((t) => (
                <span key={`+${t}`} className="rounded bg-teal/20 px-1.5 py-0.5">+ {t}</span>
              ))}
              {removed.map((t) => (
                <span key={`-${t}`} className="rounded bg-night-3 px-1.5 py-0.5 text-cream-dim line-through">{t}</span>
              ))}
            </span>
          </span>
        </label>
      )}
      {s.turnOffAutoRenew && (
        <label className="flex gap-2">
          {box("autoRenew")}
          <span>
            <b>Turn off auto-renew:</b> it expires at the end of its current four months instead of costing another $0.20.
          </span>
        </label>
      )}
    </div>
  );
}
