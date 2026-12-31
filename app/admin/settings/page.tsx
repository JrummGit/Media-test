import { headers } from "next/headers";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { autofillConfigured } from "@/lib/autofill";
import {
  etsyConfigured,
  getConnection,
  listMediaTaxonomy,
  listProcessingProfiles,
  listShippingProfiles,
  type ProcessingProfile,
  type ShippingProfile,
  type TaxonomyOption,
} from "@/lib/etsy-client";
import { getRules, getSheetToken } from "@/lib/settings";
import { PasswordForm } from "@/components/admin/PasswordForm";
import { SettingsForm, type EtsyOptions } from "@/components/admin/SettingsForm";

export default function SettingsPage({ searchParams }: PageProps<"/admin/settings">) {
  return (
    <>
      <h1 className="mb-4 font-display text-2xl">Listing settings</h1>
      <Suspense fallback={<p className="font-crt text-2xl text-cream-dim">LOADING…</p>}>
        <Settings searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const NOTICES: Record<string, string> = {
  connected: "Your Etsy shop is connected.",
  cancelled: "Etsy connection cancelled.",
  expired: "That sign-in took too long or came from another browser. Try connecting again.",
  failed: "Etsy didn't finish connecting. Check the app's callback URL and keys, then try again.",
  "not-configured": "Add ETSY_KEYSTRING and ETSY_SHARED_SECRET to the site's settings first.",
};

async function Settings({ searchParams }: { searchParams: PageProps<"/admin/settings">["searchParams"] }) {
  const admin = await requireAdmin();
  const status = (await searchParams).etsy;
  const [rules, connection, sheetToken] = await Promise.all([getRules(), etsyConfigured() ? getConnection() : null, getSheetToken()]);
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const sheet = sheetToken
    ? { inventory: `${origin}/api/sheet/inventory.csv?key=${sheetToken}`, sales: `${origin}/api/sheet/sales.csv?key=${sheetToken}` }
    : null;

  let options: EtsyOptions | null = null;
  let optionsError: string | null = null;
  if (connection) {
    try {
      const [shipping, processing, taxonomy]: [ShippingProfile[], ProcessingProfile[], TaxonomyOption[]] = await Promise.all([
        listShippingProfiles(),
        listProcessingProfiles(),
        listMediaTaxonomy(),
      ]);
      options = { shipping, processing, taxonomy };
    } catch (e) {
      optionsError = e instanceof Error ? e.message : "Couldn't load your Etsy shop's settings.";
    }
  }

  return (
    <>
    <SettingsForm
      initial={rules}
      notice={typeof status === "string" ? NOTICES[status] ?? null : null}
      claudeReady={autofillConfigured()}
      etsy={{ configured: etsyConfigured(), connection, options, optionsError }}
      sheet={sheet}
    />
    <PasswordForm email={admin.email} />
    </>
  );
}
