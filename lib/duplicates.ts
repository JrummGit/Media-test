/**
 * Spots listings that are probably the same item under different titles,
 * like "E.T. The Extra-Terrestrial VHS 1988 MCA…" and "E.T. The Extra-Terrestrial [VHS - 1998]".
 * Pure, so it can be tested. It flags possibilities; the seller decides.
 */
import { decodeEntities, guessFormat, type EtsyListing } from "@/lib/sheet";

/** Words that describe the copy or pad a title for search, not which item it is. */
const FILLER = new Set(
  (
    "a an the and or of in on to for with by at from is it its my your our " +
    "vhs tape tapes video videos videocassette cassette cassettes cd cds compact disc discs dvd " +
    "vintage rare retro classic classics original sealed factory new used tested works plays playing great good " +
    "condition case clamshell slipcover sleeve cover box boxed edition release version collection collectors collector " +
    "movie movies film films home hi fi stereo ntsc pg rated unrated widescreen fullscreen digitally mastered remastered " +
    "single album ep lp music soundtrack ost tested exclusive unique deluxe special " +
    "80s 90s 70s 60s 00s eighties nineties family comedy drama action horror thriller adventure kids childrens children " +
    "i s"
  ).split(" "),
);

/** Sequel and part markers: "Rocky" and "Rocky II" are different items. */
const SEQUEL = /^(\d{1,2}|ii|iii|iv|vi|vii|viii|ix|part)$/;

export function titleWords(title: string): Set<string> {
  const text = decodeEntities(title)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’‘`]/g, "")
    // "E.T." -> "et", "U.S.A." -> "usa"
    .replace(/\b([a-z])\.(?=[a-z]\.)/g, "$1")
    .replace(/\b([a-z])\.(?=\s|$|[^a-z])/g, "$1")
    .replace(/[^a-z0-9]+/g, " ");
  const words = new Set<string>();
  for (const w of text.split(" ")) {
    if (!w || FILLER.has(w)) continue;
    if (/^(19|20)\d\d$/.test(w)) continue; // years: editions differ, the item doesn't
    words.add(w);
  }
  return words;
}

export interface Matcher {
  similar(a: string, b: string, formatA?: string, formatB?: string): boolean;
}

/**
 * Builds a matcher that also ignores words used across much of the shop
 * (a seller's own title template, like "Tested" or "Slipcover").
 */
export function makeMatcher(shopTitles: string[]): Matcher {
  const df = new Map<string, number>();
  for (const t of shopTitles) for (const w of titleWords(t)) df.set(w, (df.get(w) ?? 0) + 1);
  const limit = Math.max(6, shopTitles.length * 0.08);
  const key = (t: string) => new Set([...titleWords(t)].filter((w) => (df.get(w) ?? 0) <= limit));

  return {
    similar(a, b, formatA, formatB) {
      if (formatA && formatB && formatA !== formatB) return false;
      const A = key(a);
      const B = key(b);
      if (!A.size || !B.size) return false;
      const shared = [...A].filter((w) => B.has(w));
      if (!shared.length) return false;
      // A sequel number on one side only means a different film or album.
      const seqA = [...A].filter((w) => SEQUEL.test(w));
      const seqB = [...B].filter((w) => SEQUEL.test(w));
      if (seqA.some((w) => !B.has(w)) || seqB.some((w) => !A.has(w))) return false;
      const small = Math.min(A.size, B.size);
      const letters = shared.join("").length;
      if (letters < 4) return false;
      // Every word of the shorter title appears in the longer one (or nearly all, for longer titles).
      return shared.length / small >= (small >= 4 ? 0.75 : 1);
    },
  };
}

const formatOf = (l: EtsyListing) => guessFormat(decodeEntities(l.title), l.tags ?? []);

/** Pairs of live listings (active or draft) that look like the same item. */
export function duplicatePairs(listings: EtsyListing[]): [EtsyListing, EtsyListing][] {
  const matcher = makeMatcher(listings.map((l) => l.title));
  const live = listings.filter((l) => l.state === "active" || l.state === "draft");
  const pairs: [EtsyListing, EtsyListing][] = [];
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      if (matcher.similar(a.title, b.title, formatOf(a) || undefined, formatOf(b) || undefined)) pairs.push([a, b]);
    }
  }
  return pairs;
}

export const pairKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Shop listings that look like the item being listed, live ones first. */
export function findSimilar(listings: EtsyListing[], title: string, format?: string): EtsyListing[] {
  if (!title.trim()) return [];
  const matcher = makeMatcher(listings.map((l) => l.title));
  const order: Record<string, number> = { active: 0, draft: 1, sold_out: 2, expired: 3, inactive: 4 };
  return listings
    .filter((l) => matcher.similar(title, l.title, format || undefined, formatOf(l) || undefined))
    .sort((a, b) => (order[a.state] ?? 9) - (order[b.state] ?? 9))
    .slice(0, 4);
}
