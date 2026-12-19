import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { etsyOnly } from "@/lib/mode";
import { Dashboard } from "@/components/admin/Dashboard";

// The dashboard reads the whole shop from Etsy.
export const maxDuration = 60;

export default function AdminHome() {
  return (
    <Suspense fallback={<p className="font-crt text-2xl text-cream-dim">TUNING IN TO ETSY…</p>}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  await requireAdmin();
  // With the public shop on, the listings list stays the back room's front page.
  if (!etsyOnly()) redirect("/admin/listings");
  return <Dashboard />;
}
