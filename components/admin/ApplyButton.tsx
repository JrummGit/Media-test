"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** Runs one shop-setup step after a confirm, then shows exactly what changed. */
export function ApplyButton({
  action,
  label,
  doneLabel,
  disabled,
}: {
  action: () => Promise<{ done: string[]; failed: string[] }>;
  label: string;
  doneLabel: string;
  disabled: boolean;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<{ done: string[]; failed: string[] } | null>(null);

  function run() {
    setConfirm(false);
    start(async () => {
      try {
        setResult(await action());
      } catch (e) {
        setResult({ done: [], failed: [e instanceof Error ? e.message : "Something went wrong. Refresh and try again."] });
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      {disabled && !busy && !result ? (
        <p className="text-sm text-cream-dim">{doneLabel}.</p>
      ) : confirm ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">This changes your live Etsy shop.</span>
          <button type="button" onClick={run} className="rounded-md bg-pink px-4 py-2 font-display text-white">Yes, apply</button>
          <button type="button" onClick={() => setConfirm(false)} className="rounded-md border border-night-3 px-4 py-2">Cancel</button>
        </div>
      ) : (
        !result && (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            disabled={busy || disabled}
            className="rounded-md bg-teal px-4 py-2 font-display text-night hover:brightness-110 disabled:opacity-50"
          >
            {busy ? "Working… this can take a minute" : label}
          </button>
        )
      )}
      {result && (
        <div className="rounded-md border border-night-3 p-3 text-sm">
          {result.done.map((d) => <p key={d}>✓ {d}</p>)}
          {result.failed.map((f) => <p key={f} className="text-tape">✗ {f}</p>)}
          {!result.done.length && !result.failed.length && <p>Nothing needed changing.</p>}
        </div>
      )}
    </div>
  );
}
