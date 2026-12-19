import { connection, NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { completeConnection, EtsyError } from "@/lib/etsy-client";
import { etsyRedirectUri, OAUTH_COOKIE } from "../redirect-uri";

/** Etsy sends the seller back here after they approve (or cancel). */
export async function GET(request: NextRequest) {
  await connection(); // per request, never prerendered: it handles sign-in state
  await requireAdmin();
  const back = (status: string) => {
    const res = NextResponse.redirect(new URL(`/admin/settings?etsy=${status}`, request.url));
    res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/etsy" });
    return res;
  };

  const q = request.nextUrl.searchParams;
  let saved: { verifier?: string; state?: string } = {};
  try {
    saved = JSON.parse(request.cookies.get(OAUTH_COOKIE)?.value ?? "{}");
  } catch {}
  if (q.get("error")) return back("cancelled");
  const code = q.get("code");
  if (!code || !saved.verifier || !saved.state || q.get("state") !== saved.state) return back("expired");

  try {
    await completeConnection(code, saved.verifier, etsyRedirectUri(request.nextUrl.origin));
  } catch (e) {
    console.error("Etsy connect failed:", e instanceof EtsyError ? e.message : e);
    return back("failed");
  }
  return back("connected");
}
