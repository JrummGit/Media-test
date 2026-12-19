/** The back-room dashboard's numbers, from the same data as the Google Sheet. Pure. */
import type { EtsyListing, SaleLine } from "@/lib/sheet";

export interface Period {
  orders: number;
  items: number;
  /** What buyers paid: items plus shipping. */
  sales: number;
  profit: number;
}

export interface DashboardStats {
  month: Period;
  lastMonth: Period;
  allTime: Period;
  active: number;
  /** Asking price of everything in stock. */
  stockValue: number;
  soldOut: number;
  etsyDrafts: number;
  listedThisMonth: number;
  /** Paid orders not yet marked shipped. */
  toShip: number;
  recent: SaleLine[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const counted = (l: SaleLine) => !/canceled|fully refunded/i.test(l.status);

function period(lines: SaleLine[]): Period {
  const live = lines.filter(counted);
  return {
    orders: new Set(live.map((l) => l.order)).size,
    items: live.reduce((n, l) => n + l.quantity, 0),
    sales: round2(live.reduce((n, l) => n + l.itemTotal + l.shipping, 0)),
    profit: round2(live.reduce((n, l) => n + l.profit, 0)),
  };
}

/** "2026-12" for a date, in UTC like the sheet's dates. */
const monthOf = (d: Date) => d.toISOString().slice(0, 7);

export function dashboardStats(listings: EtsyListing[], lines: SaleLine[], now = new Date()): DashboardStats {
  const thisMonth = monthOf(now);
  const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const lastMonth = monthOf(prev);
  const active = listings.filter((l) => l.state === "active");
  return {
    month: period(lines.filter((l) => l.orderDate.startsWith(thisMonth))),
    lastMonth: period(lines.filter((l) => l.orderDate.startsWith(lastMonth))),
    allTime: period(lines),
    active: active.length,
    stockValue: round2(active.reduce((n, l) => n + (l.price.amount / l.price.divisor) * l.quantity, 0)),
    soldOut: listings.filter((l) => l.state === "sold_out").length,
    etsyDrafts: listings.filter((l) => l.state === "draft").length,
    listedThisMonth: listings.filter((l) => {
      const ts = l.original_creation_timestamp ?? l.created_timestamp;
      return ts ? monthOf(new Date(ts * 1000)) === thisMonth : false;
    }).length,
    toShip: new Set(lines.filter((l) => counted(l) && l.shipped === "No").map((l) => l.order)).size,
    recent: lines.slice(0, 6),
  };
}

export interface SlowMover {
  listing: EtsyListing;
  /** Whole months since it was first listed. */
  months: number;
}

export interface SlowMovers {
  items: SlowMover[];
  /** Renewal fees a year for the ones set to auto-renew: $0.20 every four months each. */
  yearlyRenewals: number;
}

const DAY = 86_400_000;

/** Active listings first listed 6+ months ago with no sale in the last 6 months, oldest first. */
export function slowMovers(listings: EtsyListing[], lines: SaleLine[], now = new Date(), months = 6): SlowMovers {
  const cutoff = now.getTime() - months * 30.44 * DAY;
  const recentSale = new Set(
    lines.filter((l) => counted(l) && new Date(`${l.orderDate}T00:00:00Z`).getTime() >= cutoff).map((l) => l.listingId),
  );
  const items = listings
    .filter((l) => l.state === "active")
    .flatMap((l) => {
      const ts = l.original_creation_timestamp ?? l.created_timestamp;
      if (!ts || ts * 1000 > cutoff || recentSale.has(l.listing_id)) return [];
      return [{ listing: l, months: Math.floor((now.getTime() - ts * 1000) / (30.44 * DAY)) }];
    })
    .sort((a, b) => b.months - a.months);
  const renewing = items.filter((i) => i.listing.should_auto_renew !== false).length;
  return { items, yearlyRenewals: round2(renewing * 0.2 * 3) };
}
