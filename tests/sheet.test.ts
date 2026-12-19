import { describe, expect, it } from "vitest";
import { decodeEntities, guessFormat, inventoryTable, saleLines, salesTable, toCsv, type EtsyListing, type EtsyReceipt } from "@/lib/sheet";

const usd = (cents: number) => ({ amount: cents, divisor: 100, currency_code: "USD" });
const ts = (iso: string) => Date.parse(iso) / 1000;

const receipts: EtsyReceipt[] = [
  {
    receipt_id: 11,
    status: "Completed",
    is_shipped: true,
    created_timestamp: ts("2026-12-01T15:00:00Z"),
    transactions: [
      { listing_id: 1, title: "Neon Drive VHS", quantity: 1, price: usd(1299), shipping_cost: usd(450), shipped_timestamp: ts("2026-12-02T10:00:00Z") },
      { listing_id: 2, title: "Pastel Hours Cassette", quantity: 2, price: usd(600), shipping_cost: usd(100) },
    ],
  },
  {
    receipt_id: 12,
    status: "Canceled",
    is_shipped: false,
    created_timestamp: ts("2026-12-05T15:00:00Z"),
    transactions: [{ listing_id: 1, title: "Neon Drive VHS", quantity: 1, price: usd(1299), shipping_cost: usd(450) }],
  },
];

describe("saleLines", () => {
  const lines = saleLines(receipts, 1.5);

  it("lists newest orders first, one row per item", () => {
    expect(lines.map((l) => l.order)).toEqual([12, 11, 11]);
  });

  it("estimates fees and profit", () => {
    const vhs = lines.find((l) => l.order === 11 && l.listingId === 1)!;
    // (12.99 + 4.50) × 9.5% + $0.25 processing + $0.20 listing = 2.11
    expect(vhs).toMatchObject({ itemTotal: 12.99, shipping: 4.5, fees: 2.11, cost: 1.5, profit: 13.88, shipped: "Yes", shippedOn: "2026-12-02" });
    const tape = lines.find((l) => l.listingId === 2)!;
    // (12.00 + 1.00) × 9.5% + 2 × $0.20 (no second fixed fee in the same order) = 1.64
    expect(tape).toMatchObject({ quantity: 2, unitPrice: 6, itemTotal: 12, fees: 1.64, cost: 3, profit: 8.36 });
  });

  it("counts canceled orders as zero", () => {
    expect(lines[0]).toMatchObject({ status: "Canceled", fees: 0, cost: 0, profit: 0, shipped: "No" });
  });

  it("makes a table with a header", () => {
    expect(salesTable(lines)[0][0]).toBe("Order date");
    expect(salesTable(lines)).toHaveLength(4);
  });
});

describe("inventoryTable", () => {
  const listings: EtsyListing[] = [
    { listing_id: 1, title: "Neon Drive", state: "active", quantity: 1, price: usd(1299), num_favorers: 3, tags: ["vhs"], original_creation_timestamp: ts("2026-11-01T00:00:00Z") },
    { listing_id: 2, title: "Pastel Hours Cassette 1984", state: "sold_out", quantity: 0, price: usd(600), original_creation_timestamp: ts("2026-11-20T00:00:00Z") },
    { listing_id: 3, title: "Untitled", state: "draft", quantity: 1, price: usd(500), url: "https://etsy.example/3" },
  ];
  const rows = inventoryTable(listings, saleLines(receipts, 1.5), 1.5, new Map([[3, "cd" as const]]));

  it("shows newest first, with formats, sales and links", () => {
    expect(rows[0][0]).toBe("Listing ID");
    expect(rows.slice(1).map((r) => r[0])).toEqual([2, 1, 3]);
    const [tape, vhs, draft] = rows.slice(1);
    expect(tape.slice(2, 8)).toEqual(["Cassette", "Sold out", 6, 0, 2, 12]);
    // The canceled second order doesn't count.
    expect(vhs.slice(2, 8)).toEqual(["VHS", "Active", 12.99, 1, 1, 12.99]);
    expect(draft[2]).toBe("CD");
    expect(draft[12]).toBe("https://etsy.example/3");
    expect(vhs[12]).toBe("https://www.etsy.com/listing/1");
  });
});

describe("guessFormat", () => {
  it("reads the format from the title or tags", () => {
    expect(guessFormat("Jurassic Park VHS 1993")).toBe("vhs");
    expect(guessFormat("Nevermind", ["cd", "grunge"])).toBe("cd");
    expect(guessFormat("Thriller Cassette Tape")).toBe("cassette");
    expect(guessFormat("Mystery box")).toBe("");
  });
});

describe("order-level shipping", () => {
  it("goes on the first item when no item carries its own", () => {
    const [first, second] = saleLines(
      [
        {
          receipt_id: 20,
          status: "Completed",
          is_shipped: true,
          created_timestamp: ts("2026-12-10T00:00:00Z"),
          total_shipping_cost: usd(500),
          transactions: [
            { listing_id: 5, title: "A", quantity: 1, price: usd(1000), shipping_cost: usd(0) },
            { listing_id: 6, title: "B", quantity: 1, price: usd(1000), shipping_cost: usd(0) },
          ],
        },
      ],
      1.5,
    );
    expect([first.shipping, second.shipping]).toEqual([5, 0]);
  });

  it("isn't counted twice when items already carry it", () => {
    const [line] = saleLines([{ ...receipts[0], total_shipping_cost: usd(550), transactions: [receipts[0].transactions[0]] }], 1.5);
    expect(line.shipping).toBe(4.5);
  });
});

describe("decodeEntities", () => {
  it("turns Etsy's escaped titles back into text", () => {
    expect(decodeEntities("Don&#39;t Stop Believin&#39; &amp; Open Arms &quot;Live&quot; &#x2014; &bogus;")).toBe(`Don't Stop Believin' & Open Arms "Live" — &bogus;`);
  });
});

describe("toCsv", () => {
  it("quotes commas and quotes, and never lets text run as a formula", () => {
    expect(toCsv([["a,b", 'say "hi"', "=SUM(A1)", 1.5, "line\nbreak"]])).toBe('"a,b","say ""hi""",\'=SUM(A1),1.5,line break\n');
  });
});

describe("postage", () => {
  it("comes off once per order, on its first item", () => {
    const lines = saleLines(receipts, 1.5, 6.5);
    const [canceled, vhs, tape] = [lines[0], lines.find((l) => l.listingId === 1 && l.order === 11)!, lines.find((l) => l.listingId === 2)!];
    expect(vhs).toMatchObject({ postage: 6.5, profit: 7.38 });
    expect(tape).toMatchObject({ postage: 0, profit: 8.36 });
    expect(canceled).toMatchObject({ postage: 0, profit: 0 });
    expect(salesTable(lines)[0]).toContain("Est. postage");
  });
});
