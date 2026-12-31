"use client";

import { useActionState } from "react";
import { setAdminPassword } from "@/app/admin/login/actions";

const field = "w-full rounded-md border border-night-3 bg-night-2 px-3 py-2 text-cream focus:border-teal focus:outline-none";

/** Sets the password used on the sign-in page, so day to day there's no email to wait for. */
export function PasswordForm({ email }: { email: string }) {
  const [state, save, saving] = useActionState(setAdminPassword, {});
  return (
    <section className="mt-10 max-w-2xl space-y-3 rounded-lg border border-night-3 bg-night-2/60 p-4">
      <h2 className="font-crt text-2xl text-mustard">SIGN-IN PASSWORD</h2>
      <p className="text-sm text-cream-dim">
        Set a password so you can sign in without waiting for an email. Let your phone save it, and it fills in with Face ID or your
        fingerprint next time. The emailed code still works if you forget it.
      </p>
      <form action={save} className="space-y-3">
        {/* Tells password managers which account this password belongs to. */}
        <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
        <label className="block text-sm text-cream-dim" htmlFor="new-password">New password (10+ characters)</label>
        <input id="new-password" name="password" type="password" autoComplete="new-password" minLength={10} required className={field} />
        <label className="block text-sm text-cream-dim" htmlFor="confirm-password">Type it again</label>
        <input id="confirm-password" name="confirm" type="password" autoComplete="new-password" minLength={10} required className={field} />
        {state.error && <p className="text-sm text-tape">{state.error}</p>}
        {state.ok && <p className="text-sm text-teal">✓ Saved. Use it on the sign-in page from now on.</p>}
        <button disabled={saving} className="rounded-md bg-teal px-4 py-2 font-display text-night hover:brightness-110 disabled:opacity-50">
          {saving ? "Saving…" : "Save password"}
        </button>
      </form>
    </section>
  );
}
