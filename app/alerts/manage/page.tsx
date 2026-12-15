import Link from "next/link";
import type { Metadata } from "next";
import { Link2Off } from "lucide-react";
import { AlertsMessage, AlertsShell } from "@/components/alerts/AlertsShell";
import { ManageAlertsForm } from "@/components/alerts/ManageAlertsForm";
import { alertFormOptions, subscriberByToken } from "@/lib/alerts/queries";
import { whatsappAlertsEnabled } from "@/lib/alerts/config";

/* ==========================================================================
 * /alerts/manage?token=…  Change what you follow, or switch alerts off/on.
 * The token comes from the link in an alert or "manage" email.
 * ========================================================================== */

export const metadata: Metadata = { title: "Manage your alerts — Domnine", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Shows a number like 2348012345678 as +234 801 234 5678 in the form. */
function displayNumber(digits: string | null) {
  if (!digits) return "";
  return digits.startsWith("234") && digits.length === 13
    ? `+234 ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`
    : `+${digits}`;
}

export default async function ManageAlertsPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const [sub, options] = await Promise.all([subscriberByToken(token), alertFormOptions()]);

  if (!sub) {
    return (
      <AlertsShell eyebrow="Event alerts" title="That link didn't work">
        <AlertsMessage icon={<Link2Off className="h-7 w-7" />} title="Link not recognised">
          It may be incomplete. Open it again from one of our emails, or{" "}
          <Link href="/alerts" className="font-medium text-violet-600 underline underline-offset-2">
            enter your email here
          </Link>{" "}
          and we'll send you a fresh link.
        </AlertsMessage>
      </AlertsShell>
    );
  }

  return (
    <AlertsShell eyebrow="Event alerts" title="Manage your alerts" intro="Change the cities and kinds of events you follow, or switch alerts off.">
      <ManageAlertsForm
        token={token}
        email={sub.email}
        initial={{
          cities: sub.cities,
          categories: sub.categories,
          whatsappOptIn: sub.whatsappOptIn,
          whatsappNumber: displayNumber(sub.whatsappNumber),
        }}
        // A PENDING subscription is switched on by saving from this page's
        // "Turn alerts back on" button, or by the confirm link.
        initialActive={sub.status === "ACTIVE"}
        cityOptions={options.cities}
        categoryOptions={options.categories}
        whatsappLive={whatsappAlertsEnabled()}
      />
    </AlertsShell>
  );
}
