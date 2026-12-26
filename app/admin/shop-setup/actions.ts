"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import {
  createShippingUpgrade,
  createShopSection,
  listAllListings,
  listShippingProfilesFull,
  listShopSections,
  listUsCarriers,
  updateListing,
  updateShippingDestination,
} from "@/lib/etsy-client";
import { planSections, planShipping } from "@/lib/shop-plan";

const msg = (e: unknown) => (e instanceof Error && e.message ? e.message : "Etsy returned an error.");

export interface StepResult {
  done: string[];
  failed: string[];
}

/** Creates the missing sections, then files each active listing into its section. Re-plans from Etsy first. */
export async function applySections(): Promise<StepResult> {
  await requireAdmin();
  const out: StepResult = { done: [], failed: [] };
  const [listings, existing] = await Promise.all([listAllListings(), listShopSections()]);
  const plan = planSections(listings, existing);
  const ids = new Map(existing.map((s) => [s.title.toLowerCase(), s.shop_section_id]));
  for (const title of plan.create) {
    try {
      ids.set(title.toLowerCase(), await createShopSection(title));
      out.done.push(`Created section "${title}"`);
    } catch (e) {
      out.failed.push(`Section "${title}": ${msg(e)}`);
    }
  }
  let moved = 0;
  for (const m of plan.moves) {
    const id = ids.get(m.section.toLowerCase());
    if (!id) continue; // its section failed to create, reported above
    try {
      await updateListing(m.listingId, { shop_section_id: id });
      moved++;
    } catch (e) {
      out.failed.push(`${m.title.slice(0, 60)}: ${msg(e)}`);
    }
  }
  if (moved) out.done.push(`Filed ${moved} ${moved === 1 ? "listing" : "listings"} into sections`);
  revalidatePath("/admin/shop-setup");
  return out;
}

/** Moves each shipping profile's US rate to Media Mail and adds the old service as an upgrade. Re-plans from Etsy first. */
export async function applyShipping(): Promise<StepResult> {
  await requireAdmin();
  const out: StepResult = { done: [], failed: [] };
  const [profiles, carriers] = await Promise.all([listShippingProfilesFull(), listUsCarriers()]);
  for (const p of planShipping(profiles, carriers)) {
    if (!p.change) continue;
    const c = p.change;
    // Add the upgrade first, so buyers never lose the faster option even if the next step fails.
    if (c.upgrade) {
      try {
        await createShippingUpgrade(p.profileId, c.upgrade);
        out.done.push(`"${p.profileTitle}": added ${c.upgrade.name} as an upgrade (+$${c.upgrade.price.toFixed(2)})`);
      } catch (e) {
        out.failed.push(`"${p.profileTitle}" upgrade: ${msg(e)}. Its US rate was left unchanged.`);
        continue;
      }
    }
    try {
      await updateShippingDestination(p.profileId, c.destinationId, {
        primary: c.mediaMail.primary,
        secondary: c.mediaMail.secondary,
        carrierId: c.mediaMail.carrierId,
        mailClass: c.mediaMail.mailClass,
      });
      out.done.push(`"${p.profileTitle}": US shipping is now USPS Media Mail, $4.50 + $1.00 each extra`);
    } catch (e) {
      out.failed.push(`"${p.profileTitle}" Media Mail: ${msg(e)}`);
    }
  }
  revalidatePath("/admin/shop-setup");
  return out;
}
