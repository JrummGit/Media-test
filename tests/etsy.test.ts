import { describe, expect, it } from "vitest";
import { normalizeAutofill } from "@/lib/autofill-shape";
import { buildEtsyDraft, cleanEtsyTags, cleanEtsyTitle, etsyWhenMade, guessTaxonomy, isEtsyVintage } from "@/lib/etsy";
import { DEFAULT_RULES, normalizeRules } from "@/lib/rules";

const now = new Date("2026-12-19T12:00:00Z");

describe("cleanEtsyTitle", () => {
  it("allows each of & : + % only once", () => {
    expect(cleanEtsyTitle("Tom & Jerry: Kitty & Mouse: The Movie + Bonus + More")).toBe(
      "Tom & Jerry: Kitty and Mouse - The Movie + Bonus More",
    );
  });

  it("strips characters Etsy rejects and caps at 140 on a word boundary", () => {
    expect(cleanEtsyTitle("Price $5 ½ off — Neon Drive")).toBe("Price 5 off — Neon Drive");
    const long = `Jurassic Park ★ VHS 1993 ${"Dinosaur Collector Edition ".repeat(8)}`;
    const t = cleanEtsyTitle(long);
    expect(t.length).toBeLessThanOrEqual(140);
    expect(t).not.toContain("★");
    expect(t.endsWith(" ")).toBe(false);
    expect(long).toContain(t.split(" ").slice(-1)[0]);
  });
});

describe("cleanEtsyTags", () => {
  it("keeps 13 unique tags of 20 characters or fewer", () => {
    const tags = cleanEtsyTags(["VHS", "vhs", "90s horror movie collectors item", "cult!", ...Array.from({ length: 20 }, (_, i) => `tag ${i}`)]);
    expect(tags).toHaveLength(13);
    expect(tags.slice(0, 3)).toEqual(["VHS", "90s horror movie col", "cult"]);
    expect(tags.every((t) => t.length <= 20)).toBe(true);
  });
});

describe("etsyWhenMade", () => {
  it("uses decades before 2000", () => {
    expect(etsyWhenMade(1987, now)).toBe("1980s");
    expect(etsyWhenMade(1999, now)).toBe("1990s");
  });

  it("buckets the 2000s at the 20-year vintage line", () => {
    expect(etsyWhenMade(2003, now)).toBe("2000_2006");
    expect(etsyWhenMade(2003, new Date("2025-06-01"))).toBe("2000_2005");
  });

  it("rejects items too new to count as vintage", () => {
    expect(isEtsyVintage(2006, now)).toBe(true);
    expect(isEtsyVintage(2007, now)).toBe(false);
    expect(() => etsyWhenMade(2010, now)).toThrow(/vintage/);
  });
});

describe("buildEtsyDraft", () => {
  const item = {
    format: "vhs" as const,
    releaseYear: 1991,
    priceCents: 1299,
    etsyTitle: "The Great Mall Caper VHS 1991",
    etsyDescription: "  A comedy.  ",
    etsyTags: ["vhs", "comedy"],
  };
  const settings = { taxonomyId: 1, shippingProfileId: 2, readinessStateId: 3 };

  it("builds a vintage physical listing", () => {
    expect(buildEtsyDraft(item, settings, now)).toMatchObject({
      quantity: 1,
      title: "The Great Mall Caper VHS 1991",
      description: "A comedy.",
      price: 12.99,
      who_made: "someone_else",
      when_made: "1990s",
      is_supply: false,
      taxonomy_id: 1,
      shipping_profile_id: 2,
      readiness_state_id: 3,
      tags: "vhs,comedy",
    });
  });

  it("needs a title and description", () => {
    expect(() => buildEtsyDraft({ ...item, etsyTitle: "" }, settings, now)).toThrow(/title/);
    expect(() => buildEtsyDraft({ ...item, etsyDescription: " " }, settings, now)).toThrow(/description/);
  });
});

describe("guessTaxonomy", () => {
  const nodes = [
    { id: 1, path: "Electronics > Audio > Cassette Players" },
    { id: 2, path: "Music > Recorded Audio > Cassettes" },
    { id: 3, path: "Music > Recorded Audio > CDs" },
    { id: 4, path: "Movies > VHS" },
  ];
  it("matches on the last part of the path", () => {
    expect(guessTaxonomy(nodes, "cassette")).toBe(2);
    expect(guessTaxonomy(nodes, "cd")).toBe(3);
    expect(guessTaxonomy(nodes, "vhs")).toBe(4);
  });
});

describe("normalizeAutofill", () => {
  it("tidies Claude's answer and appends the footer once", () => {
    const r = normalizeAutofill(
      {
        format: "cassette",
        title: " Pastel Hours ",
        creator: "Velvet Static",
        releaseYear: 1984,
        genres: ["Synth-pop", "synth-pop", "New Wave", "Pop", "Extra"],
        shopTags: ["80s"],
        priceCents: 1199.6,
        priceReasoning: "Common cassette.",
        etsyTitle: "Velvet Static Pastel Hours Cassette 1984",
        etsyDescription: "Original 1984 cassette.",
        etsyTags: ["cassette tape", "80s synth pop music collection"],
        checkThese: ["Year is a guess"],
      },
      "vhs",
      "Ships in 2 days.",
      now,
    );
    expect(r.format).toBe("cassette");
    expect(r.title).toBe("Pastel Hours");
    expect(r.genres).toEqual(["Synth-pop", "New Wave", "Pop"]);
    expect(r.priceCents).toBe(1200);
    expect(r.etsyDescription).toBe("Original 1984 cassette.\n\nShips in 2 days.");
    expect(r.etsyTags).toEqual(["cassette tape", "80s synth pop music"]);
  });

  it("drops values it can't trust", () => {
    const r = normalizeAutofill({ format: "laserdisc", releaseYear: 1800, priceCents: 5 }, "cd", "", now);
    expect(r).toMatchObject({ format: "cd", releaseYear: null, priceCents: null, title: "", etsyTags: [] });
  });
});

describe("normalizeRules", () => {
  it("fills in defaults and drops bad ids", () => {
    const r = normalizeRules({ pricing: "All $5", etsy: { shippingProfileId: { vhs: 12, cd: "x" }, readinessStateId: -1 } });
    expect(r.pricing).toBe("All $5");
    expect(r.titleStyle).toBe(DEFAULT_RULES.titleStyle);
    expect(r.etsy.shippingProfileId).toEqual({ vhs: 12, cassette: null, cd: null });
    expect(r.etsy.readinessStateId).toBeNull();
  });
});
