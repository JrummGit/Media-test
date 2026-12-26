import { describe, expect, it } from "vitest";
import { planSections, planShipping, sectionFor, type EtsyCarrier, type EtsyShippingProfile } from "@/lib/shop-plan";
import type { EtsyListing } from "@/lib/sheet";

describe("shop sections", () => {
  it("files listings by title and format", () => {
    expect(sectionFor("GoldenEye, James Bond 007, Pierce Brosnan, 1995, VHS Tape, Tested")).toBe("James Bond 007 VHS");
    expect(sectionFor("The Lawnmower Man, Pierce Brosnan, 1997 VHS, 90s Sci-Fi")).toBe("Sci-Fi & Fantasy VHS");
    expect(sectionFor("Jimmy Buffett “Christmas Island” CD (Tested!) 1996")).toBe("Holiday Favorites");
    expect(sectionFor("White Christmas, Irving Berlin, 1990, VHS, Sealed")).toBe("Holiday Favorites");
    expect(sectionFor("The Breakfast Club, MCA Universal, 1990 VHS")).toBe("Comedy VHS");
    // The soundtrack cassette isn't a comedy VHS.
    expect(sectionFor("The Breakfast Club Soundtrack, A&M, 1985, Cassette Tape")).toBeNull();
    expect(sectionFor("Rave Un2 the Joy Fantastic, Prince, 1999, Cassette Tape, Sealed")).toBe("Soul & Go-Go Cassettes");
    expect(sectionFor("Norah Jones “Come Away With Me” CD (Tested!) 2002")).toBe("90s & 2000s CDs");
  });

  it("only moves listings not already in the right section, and only creates sections in use", () => {
    const l = (id: number, title: string, section?: number): EtsyListing & { shop_section_id?: number } => ({
      listing_id: id, title, state: "active", quantity: 1, price: { amount: 500, divisor: 100 }, shop_section_id: section,
    });
    const plan = planSections(
      [l(1, "GoldenEye, James Bond 007, VHS", 77), l(2, "Moonraker James Bond 007 VHS"), l(3, "Twister VHS 1996")],
      [{ shop_section_id: 77, title: "James Bond 007 VHS" }],
    );
    expect(plan.create).toEqual([]);
    expect(plan.moves.map((m) => m.listingId)).toEqual([2]);
    expect(plan.unsectioned.map((u) => u.listingId)).toEqual([3]);
  });
});

describe("Media Mail shipping", () => {
  const carriers: EtsyCarrier[] = [
    { shipping_carrier_id: 1, name: "USPS", domestic_classes: [{ mail_class_key: "media_mail", name: "Media Mail" }, { mail_class_key: "ground_advantage", name: "Ground Advantage" }] },
  ];
  const profile = (primary: number, secondary: number, mail: string | null = "ground_advantage"): EtsyShippingProfile => ({
    shipping_profile_id: 9,
    title: "VHS",
    profile_type: "manual",
    shipping_profile_destinations: [
      { shipping_profile_destination_id: 5, destination_country_iso: "US", primary_cost: { amount: primary, divisor: 100 }, secondary_cost: { amount: secondary, divisor: 100 }, shipping_carrier_id: 1, mail_class: mail },
    ],
    shipping_profile_upgrades: [],
  });

  it("moves US to Media Mail and keeps the old service as an upgrade at the same total", () => {
    const [p] = planShipping([profile(650, 200)], carriers);
    expect(p.change?.mediaMail).toEqual({ carrierId: 1, mailClass: "media_mail", primary: 4.5, secondary: 1 });
    expect(p.change?.upgrade).toEqual({ name: "USPS Ground Advantage", price: 2, secondaryPrice: 1, carrierId: 1, mailClass: "ground_advantage" });
  });

  it("skips calculated profiles, ones already done, and upgrades that would be free", () => {
    expect(planShipping([{ ...profile(650, 200), profile_type: "calculated" }], carriers)[0].change).toBeNull();
    expect(planShipping([profile(450, 100, "media_mail")], carriers)[0].change).toBeNull();
    expect(planShipping([profile(400, 100)], carriers)[0].change?.upgrade).toBeNull();
  });
});
