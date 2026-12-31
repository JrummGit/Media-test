import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { currentAdmin } from "@/lib/admin";
import { authClient } from "@/lib/supabase/auth";

/** Where the sign-in email's link lands. Works on any device (token hash flow). */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = (url.searchParams.get("type") ?? "email") as EmailOtpType;
  const code = url.searchParams.get("code");
  const supabase = await authClient();

  const { error } = tokenHash
    ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    : code
      ? await supabase.auth.exchangeCodeForSession(code)
      : { error: new Error("missing token") };

  // Mail apps and browsers often open a link twice in quick succession: the
  // first open signs in and the second finds the link used. If this browser
  // is already signed in, that's a success, not an error.
  if (error && (await currentAdmin())) return NextResponse.redirect(new URL("/admin", url.origin));
  return NextResponse.redirect(new URL(error ? "/admin/login?link=expired" : "/admin", url.origin));
}
