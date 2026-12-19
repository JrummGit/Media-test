import { describe, expect, it } from "vitest";
import type { EtsyListing, SaleLine } from "@/lib/sheet";
import { dashboardStats } from "@/lib/stats";

const line = (o: Partial<SaleLine>): SaleLine => ({
  orderDate: "2026-12-10",
  order: 1,
  status: "Completed",
  listingId: 1,
  item: "Tape",
  quantity: 1,
  unitPrice: 10,
  itemTotal: 10,
  shipping: 5,
  fees: 1.5,
  cost: 1.5,
  postage: 6.5,
  profit: 5.5,
  shipped: "Yes",
  shippedOn: "2026-12-11",
  ...o,
});
const listing = (o: Partial<EtsyListing>): EtsyListing => ({ listing_id: 1, title: "x", state: "active", quantity: 1, price: { amount: 1299, divisor: 100 }, ...o });
const now = new Date("2026-12-19T12:00:00Z");

describe("dashboardStats", () => {
  const lines = [
    line({ order: 3, orderDate: "2026-12-18", shipped: "No" }),
    line({ order: 3, orderDate: "2026-12-18", listingId: 2, quantity: 2, itemTotal: 20, shipping: 0, postage: 0, profit: 15, shipped: "No" }),
    line({ order: 2, orderDate: "2026-12-02", status: "Canceled", shipped: "No", profit: 0 }),
    line({ order: 1, orderDate: "2026-11-30" }),
  ];
  const listings = [
    listing({ listing_id: 1, quantity: 2, original_creation_timestamp: Date.parse("2026-12-05") / 1000 }),
    listing({ listing_id: 2, state: "sold_out", quantity: 0 }),
    listing({ listing_id: 3, state: "draft", original_creation_timestamp: Date.parse("2026-11-05") / 1000 }),
  ];
  const s = dashboardStats(listings, lines, now);

  it("splits this month from last month and skips canceled orders", () => {
    expect(s.month).toEqual({ orders: 1, items: 3, sales: 35, profit: 20.5 });
    expect(s.lastMonth).toEqual({ orders: 1, items: 1, sales: 15, profit: 5.5 });
    expect(s.allTime).toEqual({ orders: 2, items: 4, sales: 50, profit: 26 });
  });

  it("counts orders to ship once each, ignoring canceled ones", () => {
    expect(s.toShip).toBe(1);
  });

  it("sums inventory", () => {
    expect(s).toMatchObject({ active: 1, stockValue: 25.98, soldOut: 1, etsyDrafts: 1, listedThisMonth: 1 });
    expect(s.recent).toHaveLength(4);
  });

  it("handles January's last month", () => {
    expect(dashboardStats([], [line({ orderDate: "2026-12-31" })], new Date("2027-01-03T00:00:00Z")).lastMonth.orders).toBe(1);
  });
});
