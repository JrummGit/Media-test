import { connection, NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { authorizeUrl, etsyConfigured, newPkce } from "@/lib/etsy-client";
import { etsyRedirectUri, OAUTH_COOKIE } from "../redirect-uri";

/** Starts "Connect Etsy": sends the seller to Etsy to approve this site. */
export async function GET(request: NextRequest) {
  await connection(); // per request, never prerendered: it handles sign-in state
  await requireAdmin();
  if (!etsyConfigured()) return NextResponse.redirect(new URL("/admin/settings?etsy=not-configured", request.url));
  const { verifier, challenge, state } = newPkce();
  const res = NextResponse.redirect(authorizeUrl(etsyRedirectUri(request.nextUrl.origin), state, challenge));
  res.cookies.set(OAUTH_COOKIE, JSON.stringify({ verifier, state }), {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    maxAge: 600,
    path: "/api/etsy",
  });
  return res;
}
