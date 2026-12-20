import { describe, expect, it } from "vitest";
import { hasChanges, inventoryWithPrice, normalizeRefresh, priceFloorCents, type EtsyInventory } from "@/lib/refresh-shape";

const now = { title: "Rounders [VHS - 1997] Matt Damon Gambling Edward Norton Poker", tags: ["vhs", "rounders"], priceCents: 1200, autoRenew: true };

describe("suggestion clean-up", () => {
  it("covers cost and Etsy fees at the floor", () => {
    // $1.50 cost + $0.45 fixed fees, keeping 90.5% of the price
    expect(priceFloorCents(150)).toBe(216);
  });

  it("never raises the price, never more than halves it, and drops no-op fields", () => {
    const raised = normalizeRefresh({ title: now.title, tags: now.tags, priceCents: 2000, turnOffAutoRenew: false, why: "x" }, now, 150);
    expect(raised.priceCents).toBeNull();
    expect(raised.title).toBeNull();
    expect(raised.tags).toBeNull();
    expect(hasChanges(raised)).toBe(false);
    expect(normalizeRefresh({ priceCents: 100 }, now, 150).priceCents).toBe(600);
    expect(normalizeRefresh({ priceCents: 999 }, now, 150).priceCents).toBe(999);
  });

  it("applies Etsy's title and tag rules", () => {
    const s = normalizeRefresh(
      {
        title: "Rounders VHS 1997 ★ Matt Damon & Edward Norton Poker Movie",
        tags: ["rounders vhs", "matt damon", "poker movie", "90s drama", "edward norton", "a tag that is far too long to use", "rounders vhs"],
        priceCents: 1200,
        turnOffAutoRenew: true,
      },
      now,
      150,
    );
    expect(s.title).not.toContain("★");
    expect(s.tags).toEqual(["rounders vhs", "matt damon", "poker movie", "90s drama", "edward norton"]);
    expect(s.turnOffAutoRenew).toBe(true);
    expect(normalizeRefresh({ turnOffAutoRenew: true }, { ...now, autoRenew: false }, 150).turnOffAutoRenew).toBe(false);
  });
});

describe("price change for Etsy's inventory endpoint", () => {
  const inv: EtsyInventory = {
    products: [
      {
        sku: null,
        is_deleted: false,
        property_values: [],
        offerings: [{ quantity: 1, is_enabled: true, is_deleted: false, price: { amount: 1200, divisor: 100 }, readiness_state_id: null }],
      },
    ],
    price_on_property: [],
    quantity_on_property: [],
    sku_on_property: [],
  };

  it("keeps quantity and sets the new price in dollars", () => {
    expect(inventoryWithPrice(inv, 899, 555)).toEqual({
      products: [{ sku: "", property_values: [], offerings: [{ price: 8.99, quantity: 1, is_enabled: true, readiness_state_id: 555 }] }],
      price_on_property: [],
      quantity_on_property: [],
      sku_on_property: [],
      readiness_state_on_property: [],
    });
  });

  it("refuses listings with several prices, or no processing profile to send", () => {
    const two = { ...inv, products: [inv.products[0], inv.products[0]] };
    expect(inventoryWithPrice(two, 899, 555)).toBeNull();
    expect(inventoryWithPrice(inv, 899, null)).toBeNull();
  });
});
