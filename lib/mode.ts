/**
 * What this site is for. "etsy" (the default): the back room is a private
 * workbench for listing on Etsy, and the public shop is switched off.
 * "website": the full Press Play storefront with its own checkout.
 * Set SHOP_MODE=website to bring the storefront back.
 */
export type ShopMode = "etsy" | "website";

export const shopMode = (): ShopMode => (process.env.SHOP_MODE === "website" ? "website" : "etsy");
export const etsyOnly = () => shopMode() === "etsy";

/** Paths that stay open in Etsy-only mode: the back room, its sign-in link, the Etsy connection and the Google Sheets feed. */
export function isBackRoomPath(pathname: string): boolean {
  return /^\/(admin|auth|api\/etsy|api\/sheet|api\/keepalive)(\/|$)/.test(pathname);
}
