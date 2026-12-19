import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { etsyOnly, isBackRoomPath } from "@/lib/mode";

/**
 * In Etsy-only mode, closes the public shop: pages send you to the back room
 * and the shop's own APIs (checkout, Stripe) answer 404.
 *
 * Also keeps the admin's Supabase session fresh. Server Components can't
 * write cookies, so expiring tokens are refreshed here before /admin renders.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (etsyOnly() && !isBackRoomPath(pathname)) {
    if (pathname.startsWith("/api/")) return new NextResponse(null, { status: 404 });
    return NextResponse.redirect(new URL("/admin", request.url));
  }
  if (!pathname.startsWith("/admin")) return NextResponse.next();

  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

// Everything except build files and static images (the back room shows the sample covers in /seed).
export const config = { matcher: ["/((?!_next/|seed/|favicon\\.ico$).*)"] };
