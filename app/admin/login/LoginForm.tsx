"use client";

import { useActionState, useEffect, useState } from "react";
import { sendSignInCode, signInWithPassword, verifySignInCode, type LoginState } from "./actions";

const field = "w-full rounded-md border border-night-3 bg-night-2 px-3 py-2.5 text-cream focus:border-teal focus:outline-none";
const button = "w-full rounded-md bg-pink px-4 py-2.5 font-display text-white hover:brightness-110 disabled:opacity-50";
const quiet = "w-full rounded-md border border-night-3 px-4 py-2.5 hover:border-teal disabled:opacity-50";

/**
 * Password first (a browser's password manager fills it in, with Face ID on a
 * phone). The emailed sign-in link is the backup, for the first time or a
 * forgotten password.
 */
export function LoginForm() {
  const [passState, signIn, signingIn] = useActionState<LoginState, FormData>(signInWithPassword, { step: "email" });
  const [sendState, send, sending] = useActionState<LoginState, FormData>(sendSignInCode, { step: "email" });
  const [verifyState, verify, verifying] = useActionState<LoginState, FormData>(verifySignInCode, { step: "code" });
  const [email, setEmail] = useState("");
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the query string after mount
    setExpired(new URLSearchParams(location.search).get("link") === "expired");
  }, []);

  if (sendState.step === "code") {
    return (
      <div className="mt-6 space-y-4">
        <p className="rounded-md border-l-4 border-teal bg-night-2 p-3 text-sm">
          {sendState.message} Tap the link in it <b>in this same browser</b>. It works once and expires in 15 minutes.
        </p>
        <p className="text-sm text-cream-dim">
          On a phone, the Gmail app opens links in its own browser, where this sign-in can&apos;t finish. Press and hold the link and choose
          &ldquo;Open in Safari&rdquo; (or Chrome), whichever you&apos;re using now. Once you&apos;re in, set a password in Settings and you
          won&apos;t need these emails again.
        </p>
        <details className="rounded-md border border-night-3 p-3 text-sm">
          <summary className="cursor-pointer text-cream-dim">The email has a 6-digit code instead?</summary>
          <form action={verify} className="mt-3 space-y-3">
            <input type="hidden" name="email" value={sendState.email} />
            <input
              id="code"
              name="code"
              aria-label="Code from the email"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              className={`${field} font-crt text-2xl tracking-[0.4em]`}
            />
            {verifyState.error && <p className="text-tape">{verifyState.error}</p>}
            <button disabled={verifying} className={button}>{verifying ? "Checking…" : "Sign in"}</button>
          </form>
        </details>
        <p className="text-xs text-cream-dim">
          No email? Check spam. The free email service only sends 2 of these an hour, so a second one can take a while.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-6">
      {expired && <p className="text-sm text-tape">That sign-in link didn&apos;t work in this browser. Links only work in the browser that asked for them: send a new one from here, or use your password.</p>}
      <form action={signIn} className="space-y-3">
        <label className="block text-sm text-cream-dim" htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={field}
        />
        <label className="block text-sm text-cream-dim" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" className={field} />
        {passState.error && <p className="text-sm text-tape">{passState.error}</p>}
        <button disabled={signingIn} className={button}>{signingIn ? "Signing in…" : "Sign in"}</button>
      </form>

      <form action={send} className="space-y-2 border-t border-night-3 pt-5">
        <input type="hidden" name="email" value={email} />
        <p className="text-sm text-cream-dim">No password yet, or forgot it?</p>
        {sendState.error && <p className="text-sm text-tape">{sendState.error}</p>}
        <button disabled={sending || !email} className={quiet}>{sending ? "Sending…" : "Email me a sign-in link"}</button>
      </form>
    </div>
  );
}
