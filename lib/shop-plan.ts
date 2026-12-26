/**
 * The shop reorganization the seller asked for: 12 shop sections with each
 * active listing filed by title, and US shipping moved to USPS Media Mail
 * ($4.50 first item, $1.00 each extra) with the old service kept as a paid
 * upgrade. Pure: it only works out the plan from what Etsy returns.
 */
import { decodeEntities, guessFormat, type EtsyListing } from "@/lib/sheet";

type Fmt = "vhs" | "cassette" | "cd" | "any";

/** In the order they should appear in the shop. Titles are at most 24 characters (Etsy's limit). */
export const SECTIONS: { title: string; format: Fmt; match: RegExp }[] = [
  { title: "James Bond 007 VHS", format: "vhs", match: /james bond|\b007\b|goldeneye|moonraker|diamonds are forever|you only live twice|world is not enough/i },
  {
    title: "Sci-Fi & Fantasy VHS",
    format: "vhs",
    match: /jurassic park|the matrix|phantom menace|extra-?terrestrial|star wars|star trek|godzilla|total recall|x[- ]files|spawn|lawnmower man|waterworld/i,
  },
  {
    title: "Action & Westerns VHS",
    format: "vhs",
    match: /mummy|beverly hills cop|last crusade|lethal weapon|demolition man|fistful of dollars|ocean.?s eleven|rooster cogburn|mission:? impossible/i,
  },
  {
    title: "Comedy VHS",
    format: "vhs",
    match: /austin powers|good morning,? vietnam|white men can.?t jump|police academy|breakfast club|young frankenstein|caddyshack|animal house/i,
  },
  { title: "Horror & Thriller VHS", format: "vhs", match: /scream 2|psycho|misery|mimic/i },
  { title: "Drama & Romance VHS", format: "vhs", match: /sleepless in seattle|dead poets|rounders|jerry maguire|apollo 13/i },
  { title: "Kids & Family VHS", format: "vhs", match: /soccer dog|charlotte.?s web|flintstones|kermit/i },
  { title: "TV & Stand-Up VHS", format: "vhs", match: /\bwwf\b|survivor|delirious/i },
  { title: "Holiday Favorites", format: "any", match: /white christmas|christmas island/i },
  {
    title: "Soul & Go-Go Cassettes",
    format: "cassette",
    match: /prince|rare essence|al jarreau|barry white|wyclef|northeast groovers/i,
  },
  { title: "Rock & Pop Cassettes", format: "cassette", match: /level 42|joshua tree|hootie|journey/i },
  { title: "90s & 2000s CDs", format: "cd", match: /./ },
];

/** The section a listing belongs in, or null. Holiday titles win over format sections. */
export function sectionFor(title: string, tags: string[] = []): string | null {
  const t = decodeEntities(title);
  const format = guessFormat(t, tags);
  const holiday = SECTIONS.find((s) => s.title === "Holiday Favorites")!;
  if (holiday.match.test(t)) return holiday.title;
  for (const s of SECTIONS) {
    if (s.format !== "any" && s.format !== format) continue;
    if (s.match.test(t)) return s.title;
  }
  return null;
}

export interface SectionPlan {
  /** Sections to create (ones that already exist by that title are reused). */
  create: string[];
  moves: { listingId: number; title: string; section: string }[];
  /** Active listings that fit no section, left as they are. */
  unsectioned: { listingId: number; title: string }[];
  /** Listing count per section after the change. */
  counts: Record<string, number>;
}

export function planSections(
  listings: (EtsyListing & { shop_section_id?: number | null })[],
  existing: { shop_section_id: number; title: string }[],
): SectionPlan {
  const idByTitle = new Map(existing.map((s) => [s.title.toLowerCase(), s.shop_section_id]));
  const plan: SectionPlan = { create: [], moves: [], unsectioned: [], counts: {} };
  for (const s of SECTIONS) {
    plan.counts[s.title] = 0;
    if (!idByTitle.has(s.title.toLowerCase())) plan.create.push(s.title);
  }
  for (const l of listings.filter((x) => x.state === "active")) {
    const title = decodeEntities(l.title);
    const section = sectionFor(title, l.tags ?? []);
    if (!section) {
      plan.unsectioned.push({ listingId: l.listing_id, title });
      continue;
    }
    plan.counts[section]++;
    const current = idByTitle.get(section.toLowerCase());
    if (!current || l.shop_section_id !== current) plan.moves.push({ listingId: l.listing_id, title, section });
  }
  // Only create sections that will hold something.
  plan.create = plan.create.filter((t) => plan.counts[t] > 0);
  return plan;
}

// ---- Shipping -----------------------------------------------------------------

interface Money {
  amount: number;
  divisor: number;
}

export interface EtsyShippingProfile {
  shipping_profile_id: number;
  title: string;
  is_deleted?: boolean;
  profile_type?: string;
  shipping_profile_destinations?: {
    shipping_profile_destination_id: number;
    destination_country_iso?: string | null;
    destination_region?: string | null;
    primary_cost: Money;
    secondary_cost: Money;
    shipping_carrier_id?: number | null;
    mail_class?: string | null;
  }[];
  shipping_profile_upgrades?: { upgrade_id: number; upgrade_name: string; type: number }[];
}

export interface EtsyCarrier {
  shipping_carrier_id: number;
  name: string;
  domestic_classes: { mail_class_key: string; name: string }[];
}

export const MEDIA_MAIL = { primary: 4.5, secondary: 1.0 };

const dollars = (m: Money) => (m.divisor ? m.amount / m.divisor : 0);
const round2 = (n: number) => Math.round(n * 100) / 100;

export interface ShippingPlan {
  profileId: number;
  profileTitle: string;
  /** Null when there's nothing to do or it can't be done; `note` says why. */
  change: {
    destinationId: number;
    before: { primary: number; secondary: number; service: string };
    mediaMail: { carrierId: number; mailClass: string; primary: number; secondary: number };
    /** The old service as an upgrade. Etsy adds an upgrade's price on top of Media Mail, so it's the difference. */
    upgrade: { name: string; price: number; secondaryPrice: number; carrierId: number | null; mailClass: string | null } | null;
  } | null;
  note?: string;
}

export function planShipping(profiles: EtsyShippingProfile[], carriers: EtsyCarrier[]): ShippingPlan[] {
  const usps = carriers.find((c) => /usps/i.test(c.name));
  const media = usps?.domestic_classes.find((m) => /media/i.test(m.name));
  return profiles
    .filter((p) => !p.is_deleted)
    .map((p): ShippingPlan => {
      const base = { profileId: p.shipping_profile_id, profileTitle: p.title };
      if (p.profile_type === "calculated")
        return { ...base, change: null, note: "Uses calculated shipping (Etsy works out the cost), so it was left alone." };
      const us = p.shipping_profile_destinations?.find((d) => d.destination_country_iso === "US");
      if (!us) return { ...base, change: null, note: "Has no US shipping rate, so it was left alone." };
      if (!usps || !media) return { ...base, change: null, note: "Etsy didn't list USPS Media Mail as a mail class." };
      const before = {
        primary: dollars(us.primary_cost),
        secondary: dollars(us.secondary_cost),
        service:
          usps.domestic_classes.find((m) => m.mail_class_key === us.mail_class)?.name ??
          (us.mail_class ? us.mail_class : "the current service"),
      };
      if (us.mail_class === media.mail_class_key && before.primary === MEDIA_MAIL.primary && before.secondary === MEDIA_MAIL.secondary)
        return { ...base, change: null, note: "Already on Media Mail at $4.50 / $1.00." };
      const price = round2(before.primary - MEDIA_MAIL.primary);
      const secondaryPrice = round2(Math.max(0, before.secondary - MEDIA_MAIL.secondary));
      const name = /usps/i.test(before.service) ? before.service : `USPS ${before.service}`;
      const exists = p.shipping_profile_upgrades?.some((u) => u.type === 0 && u.upgrade_name.toLowerCase() === name.toLowerCase());
      return {
        ...base,
        change: {
          destinationId: us.shipping_profile_destination_id,
          before,
          mediaMail: { carrierId: usps.shipping_carrier_id, mailClass: media.mail_class_key, ...MEDIA_MAIL },
          upgrade:
            price > 0 && !exists
              ? {
                  name,
                  price,
                  secondaryPrice,
                  carrierId: us.mail_class ? (us.shipping_carrier_id ?? usps.shipping_carrier_id) : null,
                  mailClass: us.mail_class ?? null,
                }
              : null,
        },
        note: exists
          ? `"${name}" is already an upgrade on this profile.`
          : price > 0
            ? undefined
            : `The current US rate ($${before.primary.toFixed(2)}) isn't more than Media Mail, so there's no upgrade to add.`,
      };
    });
}
