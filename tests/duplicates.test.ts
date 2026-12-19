import { describe, expect, it } from "vitest";
import { duplicatePairs, findSimilar, makeMatcher, titleWords } from "@/lib/duplicates";
import type { EtsyListing } from "@/lib/sheet";

const L = (id: number, title: string, state = "active"): EtsyListing => ({
  listing_id: id,
  title,
  state,
  quantity: 1,
  price: { amount: 800, divisor: 100 },
});

const SHOP = [
  L(1, "E.T. The Extra-Terrestrial VHS 1988 MCA Home Video Steven Spielberg Green Tape Hi-Fi Stereo PG Family Sci-Fi"),
  L(2, "E.T. The Extra-Terrestrial [VHS - 1998]"),
  L(3, "Star Wars Trilogy [VHS - 1997 - RARE] Tested, Exclusive George Lucas Interview THX Digitally Mastered"),
  L(4, "Star Wars I: The Phantom Menace"),
  L(5, "Breakin' Away - Al Jarreau [1981] - Cassette"),
  L(6, "The Masquerade is Over - Al Jarreau [1983] - Cassette"),
  L(7, "Jimmy Buffett “Christmas Island” CD (Tested!) 1996, Original Case, CD, Slipcover"),
  L(8, "Will Smith “Willennium” CD (Tested!) 1999, Original Case, CD, Slipcover, RARE"),
  L(9, "Rocky II [VHS - 1990]"),
  L(10, "Rocky [VHS - 1989]"),
  L(11, "Goldeneye [VHS - 1995]"),
  L(12, "GoldenEye James Bond 007 VHS Pierce Brosnan", "sold_out"),
];

describe("duplicate finder", () => {
  it("reads E.T. and E.T as the same word, and drops filler and years", () => {
    expect([...titleWords("E.T. The Extra-Terrestrial [VHS - 1998]")]).toEqual(["et", "extra", "terrestrial"]);
  });

  it("finds the two E.T. listings and nothing else among live listings", () => {
    const pairs = duplicatePairs(SHOP).map(([a, b]) => [a.listing_id, b.listing_id]);
    expect(pairs).toEqual([[1, 2]]);
  });

  it("keeps sequels, same-artist albums and different formats apart", () => {
    const m = makeMatcher(SHOP.map((l) => l.title));
    expect(m.similar("Rocky II", "Rocky [VHS - 1989]")).toBe(false);
    expect(m.similar(SHOP[4].title, SHOP[5].title)).toBe(false);
    expect(m.similar("Goldeneye", "Goldeneye Soundtrack", "vhs", "cd")).toBe(false);
  });

  it("matches a new item's plain title against the shop, live listings first", () => {
    const found = findSimilar(SHOP, "GoldenEye", "vhs").map((l) => l.listing_id);
    expect(found).toEqual([11, 12]);
    expect(findSimilar(SHOP, "E.T. the Extra-Terrestrial", "vhs").map((l) => l.listing_id)).toEqual([1, 2]);
    expect(findSimilar(SHOP, "Twister", "vhs")).toEqual([]);
  });
});
