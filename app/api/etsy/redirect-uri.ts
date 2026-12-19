/** Must match the callback URL registered on the Etsy app exactly. */
export function etsyRedirectUri(requestOrigin: string): string {
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  return `${site || requestOrigin}/api/etsy/callback`;
}

export const OAUTH_COOKIE = "etsy_oauth";
