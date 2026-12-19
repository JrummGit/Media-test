import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { ListingForm } from "@/components/admin/ListingForm";
import { autofillConfigured } from "@/lib/autofill";
import { etsyOnly } from "@/lib/mode";
import { etsyConfigured, getConnection } from "@/lib/etsy-client";

// Autofill reads photos with Claude, and sending to Etsy uploads them: give both time.
export const maxDuration = 120;

const etsyReady = async () => etsyConfigured() && Boolean(await getConnection());

export default function NewListingPage() {
  return (
    <>
      <h1 className="mb-4 font-display text-2xl">New listing</h1>
      <Suspense fallback={null}>
        <Gate />
      </Suspense>
    </>
  );
}

async function Gate() {
  await requireAdmin();
  return <ListingForm autofillReady={autofillConfigured()} etsyReady={await etsyReady()} etsyOnly={etsyOnly()} />;
}
