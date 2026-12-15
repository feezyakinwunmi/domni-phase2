import type { Metadata } from "next";
import { AlertsShell } from "@/components/alerts/AlertsShell";
import { AlertSignupForm } from "@/components/alerts/AlertSignupForm";
import { alertFormOptions } from "@/lib/alerts/queries";
import { alertTablesReady } from "@/lib/alerts/tables";
import { emailAlertsConfigured, whatsappAlertsEnabled } from "@/lib/alerts/config";

/* ==========================================================================
 * /alerts: sign up for new-event alerts.
 *
 * The choices come from the presets plus cities and kinds used on live
 * events (lib/alerts/queries.ts). Until the alert tables exist and email
 * is set up, the form shows but its button says "coming soon".
 * ========================================================================== */

export const metadata: Metadata = {
  title: "Get new-event alerts — Domnine",
  description: "Hear about new concerts, parties, conferences and community events near you, the moment they're published.",
};

// The city and kind lists change as events are published.
export const revalidate = 300;

export default async function AlertsPage() {
  const [{ cities, categories }, tablesReady] = await Promise.all([alertFormOptions(), alertTablesReady()]);

  return (
    <AlertsShell
      eyebrow="Event alerts"
      title="Never miss an event near you"
      intro="Pick your city and the kinds of events you love. When a matching event goes live on Domnine, we'll email you straight away."
    >
      <AlertSignupForm
        cityOptions={cities}
        categoryOptions={categories}
        whatsappLive={whatsappAlertsEnabled()}
        available={tablesReady && emailAlertsConfigured()}
      />
    </AlertsShell>
  );
}
