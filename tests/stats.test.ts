import { describe, expect, it } from "vitest";
import type { EtsyListing, SaleLine } from "@/lib/sheet";
import { dashboardStats, slowMovers } from "@/lib/stats";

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

describe("slow movers", () => {
  const now = new Date("2026-12-19T12:00:00Z");
  const ts = (iso: string) => Date.parse(iso) / 1000;
  const listing = (id: number, listed: string, extra: Partial<EtsyListing> = {}): EtsyListing => ({
    listing_id: id,
    title: `Tape ${id}`,
    state: "active",
    quantity: 1,
    price: { amount: 1000, divisor: 100 },
    original_creation_timestamp: ts(listed),
    ...extra,
  });

  it("lists active items 6+ months old with no recent sale, oldest first, and prices the renewals", () => {
    const listings = [
      listing(1, "2025-01-10T00:00:00Z"),
      listing(2, "2026-03-01T00:00:00Z"),
      listing(3, "2026-10-01T00:00:00Z"), // too new
      listing(4, "2024-05-01T00:00:00Z", { should_auto_renew: false }),
      listing(5, "2024-05-01T00:00:00Z", { state: "sold_out" }),
      listing(6, "2024-05-01T00:00:00Z", { quantity: 3 }), // sold one last month
    ];
    const lines = [{ orderDate: "2026-11-20", listingId: 6, status: "Completed" }] as SaleLine[];
    const slow = slowMovers(listings, lines, now);
    expect(slow.items.map((i) => i.listing.listing_id)).toEqual([4, 1, 2]);
    expect(slow.items[0].months).toBe(31);
    expect(slow.yearlyRenewals).toBe(1.2); // two renewing listings × $0.60
  });
});
