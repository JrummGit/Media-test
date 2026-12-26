/**
 * The Google Sheets feed: turns Etsy listings and orders into two CSV tables
 * (Inventory and Sales) that a sheet pulls in with IMPORTDATA. Pure, so it can be tested.
 */
import type { Format } from "@/lib/types";

export interface Money {
  amount: number;
  divisor: number;
  currency_code?: string;
}

export interface EtsyListing {
  listing_id: number;
  title: string;
  state: string;
  quantity: number;
  price: Money;
  url?: string;
  num_favorers?: number;
  tags?: string[];
  original_creation_timestamp?: number;
  created_timestamp?: number;
  updated_timestamp?: number;
  /** Etsy renews it for another $0.20 every four months while unsold. */
  should_auto_renew?: boolean;
  description?: string;
  shop_section_id?: number | null;
  /** Only when asked for with includes=Images. */
  images?: { url_75x75?: string; url_170x135?: string; rank?: number }[];
}

export interface EtsyTransaction {
  listing_id: number | null;
  title: string | null;
  quantity: number;
  price: Money;
  shipping_cost: Money;
  shipped_timestamp?: number | null;
}

export interface EtsyReceipt {
  receipt_id: number;
  status: string;
  is_shipped: boolean;
  created_timestamp: number;
  /** Shipping charged on the whole order; some orders carry it here instead of per item. */
  total_shipping_cost?: Money;
  transactions: EtsyTransaction[];
}

/** Etsy's standard US seller fees, for the estimate columns. */
export const ETSY_FEES = { transactionRate: 0.065, processingRate: 0.03, processingFixed: 0.25, listingFee: 0.2 };

const dollars = (m: Money | null | undefined) => (m && m.divisor ? m.amount / m.divisor : 0);
const round2 = (n: number) => Math.round(n * 100) / 100;
const day = (ts?: number | null) => (ts ? new Date(ts * 1000).toISOString().slice(0, 10) : "");

/** Etsy sends titles HTML-escaped ("Don&#39;t"). */
export function decodeEntities(s: string): string {
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return named[code.toLowerCase()] ?? m;
  });
}

const STATUS: Record<string, string> = {
  active: "Active",
  draft: "Draft",
  sold_out: "Sold out",
  expired: "Expired",
  inactive: "Inactive",
};

/** Format from the back room's own record, or a guess from the title and tags. */
export function guessFormat(title: string, tags: string[] = []): Format | "" {
  const text = `${title} ${tags.join(" ")}`;
  if (/\bvhs\b|video ?tape|videocassette/i.test(text)) return "vhs";
  if (/\bcassette\b|\bcassette tape\b/i.test(text)) return "cassette";
  if (/\bcds?\b|compact disc/i.test(text)) return "cd";
  return "";
}

const FORMAT_NAME: Record<Format, string> = { vhs: "VHS", cassette: "Cassette", cd: "CD" };

export type Cell = string | number;

export interface SaleLine {
  orderDate: string;
  order: number;
  status: string;
  listingId: number | "";
  item: string;
  quantity: number;
  unitPrice: number;
  itemTotal: number;
  shipping: number;
  fees: number;
  cost: number;
  postage: number;
  profit: number;
  shipped: string;
  shippedOn: string;
}

const COUNTED = (status: string) => !/canceled|fully refunded/i.test(status);

/**
 * One row per item sold. Fees, postage and profit are estimates; canceled or
 * fully refunded orders count as zero. Postage is the seller's average label cost per order.
 */
export function saleLines(receipts: EtsyReceipt[], costPerItem: number, postagePerOrder = 0): SaleLine[] {
  const out: SaleLine[] = [];
  for (const r of receipts) {
    // When no item carries shipping but the order does, put the order's shipping on its first item.
    const perItem = r.transactions.reduce((sum, t) => sum + dollars(t.shipping_cost), 0);
    const orderShipping = perItem === 0 ? dollars(r.total_shipping_cost) : 0;
    r.transactions.forEach((t, n) => {
      const qty = t.quantity || 1;
      const unit = dollars(t.price);
      const itemTotal = round2(unit * qty);
      const shipping = round2(dollars(t.shipping_cost) + (n === 0 ? orderShipping : 0));
      const counted = COUNTED(r.status);
      const charged = itemTotal + shipping;
      const fees = counted
        ? round2(
            charged * (ETSY_FEES.transactionRate + ETSY_FEES.processingRate) +
              (n === 0 ? ETSY_FEES.processingFixed : 0) +
              ETSY_FEES.listingFee * qty,
          )
        : 0;
      const cost = counted ? round2(costPerItem * qty) : 0;
      // Postage is paid once per order, so it goes on the order's first item.
      const postage = counted && n === 0 ? round2(postagePerOrder) : 0;
      out.push({
        orderDate: day(r.created_timestamp),
        order: r.receipt_id,
        status: r.status.replace(/^\w/, (c) => c.toUpperCase()),
        listingId: t.listing_id ?? "",
        item: decodeEntities(t.title ?? ""),
        quantity: qty,
        unitPrice: round2(unit),
        itemTotal,
        shipping,
        fees,
        cost,
        postage,
        profit: counted ? round2(charged - fees - cost - postage) : 0,
        shipped: r.is_shipped ? "Yes" : "No",
        shippedOn: day(t.shipped_timestamp),
      });
    });
  }
  return out.sort((a, b) => (a.orderDate < b.orderDate ? 1 : a.orderDate > b.orderDate ? -1 : b.order - a.order));
}

export const SALES_HEADER = [
  "Order date",
  "Order #",
  "Status",
  "Listing ID",
  "Item",
  "Qty",
  "Price each",
  "Item total",
  "Shipping charged",
  "Est. Etsy fees",
  "Your cost",
  "Est. postage",
  "Est. profit",
  "Shipped",
  "Shipped on",
];

export function salesTable(lines: SaleLine[]): Cell[][] {
  return [
    SALES_HEADER,
    ...lines.map((l) => [l.orderDate, l.order, l.status, l.listingId, l.item, l.quantity, l.unitPrice, l.itemTotal, l.shipping, l.fees, l.cost, l.postage, l.profit, l.shipped, l.shippedOn]),
  ];
}

export const INVENTORY_HEADER = [
  "Listing ID",
  "Title",
  "Format",
  "Status",
  "Price",
  "In stock",
  "Units sold",
  "Sales revenue",
  "Cost each",
  "Favorites",
  "First listed",
  "Last updated",
  "Etsy link",
];

/** One row per Etsy listing, newest first, with what each has sold. */
export function inventoryTable(listings: EtsyListing[], sales: SaleLine[], costPerItem: number, formats: Map<number, Format>): Cell[][] {
  const sold = new Map<number, { units: number; revenue: number }>();
  for (const s of sales) {
    if (s.listingId === "" || !COUNTED(s.status)) continue;
    const v = sold.get(s.listingId) ?? { units: 0, revenue: 0 };
    v.units += s.quantity;
    v.revenue = round2(v.revenue + s.itemTotal);
    sold.set(s.listingId, v);
  }
  const rows = [...listings]
    .sort((a, b) => (b.original_creation_timestamp ?? b.created_timestamp ?? 0) - (a.original_creation_timestamp ?? a.created_timestamp ?? 0))
    .map((l) => {
      const title = decodeEntities(l.title);
      const f = formats.get(l.listing_id) || guessFormat(title, l.tags);
      const s = sold.get(l.listing_id);
      return [
        l.listing_id,
        title,
        f ? FORMAT_NAME[f] : "",
        STATUS[l.state] ?? l.state,
        round2(dollars(l.price)),
        l.state === "sold_out" ? 0 : l.quantity,
        s?.units ?? 0,
        s?.revenue ?? 0,
        round2(costPerItem),
        l.num_favorers ?? 0,
        day(l.original_creation_timestamp ?? l.created_timestamp),
        day(l.updated_timestamp),
        l.url ?? `https://www.etsy.com/listing/${l.listing_id}`,
      ];
    });
  return [INVENTORY_HEADER, ...rows];
}

/** CSV that Google Sheets reads cleanly. Text starting with = + - @ is quoted with a ' so it never runs as a formula. */
export function toCsv(rows: Cell[][]): string {
  const cell = (v: Cell) => {
    if (typeof v === "number") return String(v);
    let s = v.replace(/\r?\n/g, " ");
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return /[",]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\n") + "\n";
}
