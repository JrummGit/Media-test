import { afterEach, describe, expect, it } from "vitest";
import { etsyOnly, isBackRoomPath, shopMode } from "@/lib/mode";

describe("shop mode", () => {
  const saved = process.env.SHOP_MODE;
  afterEach(() => {
    if (saved === undefined) delete process.env.SHOP_MODE;
    else process.env.SHOP_MODE = saved;
  });

  it("is Etsy-only unless the storefront is switched on", () => {
    delete process.env.SHOP_MODE;
    expect(shopMode()).toBe("etsy");
    expect(etsyOnly()).toBe(true);
    process.env.SHOP_MODE = "website";
    expect(etsyOnly()).toBe(false);
    process.env.SHOP_MODE = "something else";
    expect(etsyOnly()).toBe(true);
  });

  it("keeps only the back room, sign-in and Etsy connection open", () => {
    for (const p of ["/admin", "/admin/listings/new", "/admin/settings", "/auth/callback", "/api/etsy/connect", "/api/etsy/callback", "/api/sheet/sales.csv", "/api/keepalive"])
      expect(isBackRoomPath(p), p).toBe(true);
    for (const p of ["/", "/vhs", "/item/neon-drive-1987", "/api/checkout", "/api/stripe/webhook", "/administrator", "/api/etsyx"])
      expect(isBackRoomPath(p), p).toBe(false);
  });
});
