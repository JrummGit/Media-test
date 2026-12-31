import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentAdmin } from "@/lib/admin";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-sm py-10">
      <Suspense fallback={null}>
        <AlreadySignedIn />
      </Suspense>
      <h1 className="font-display text-3xl">Staff sign-in</h1>
      <p className="mt-2 text-cream-dim">Sign in with your password, or have a sign-in link emailed to you.</p>
      <LoginForm />
    </div>
  );
}

/** A browser that's already signed in (say, from an email link opened twice) goes straight to the dashboard. */
async function AlreadySignedIn() {
  if (await currentAdmin()) redirect("/admin");
  return null;
}
