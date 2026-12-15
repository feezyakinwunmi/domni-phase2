import { whatsappAlertsEnabled } from "@/lib/alerts/config";

/* ==========================================================================
 * NEW-EVENT ALERTS: WHATSAPP (ready, switched OFF)
 *
 * Sends the alert as a WhatsApp TEMPLATE message through Meta's WhatsApp
 * Cloud API. Nothing here runs until WHATSAPP_ALERTS_ENABLED=true and the
 * token + phone number id are set (lib/alerts/config.ts). Until then
 * people can still leave their number and tick "Also on WhatsApp", and
 * the sign-up form tells them WhatsApp alerts are coming soon.
 *
 * WHY A TEMPLATE?
 * WhatsApp only lets a business start a conversation with a message
 * template that Meta has approved in advance. Free-form text is only
 * allowed within 24 hours of the person messaging you first.
 *
 * THE TEMPLATE TO CREATE in WhatsApp Manager → Message templates:
 *   Name:      new_event_alert            (or set WHATSAPP_TEMPLATE_NAME)
 *   Category:  Marketing
 *   Language:  English                    (code "en", or WHATSAPP_TEMPLATE_LANG)
 *   Body:      New event on Domnine: {{1}}
 *              When: {{2}}
 *              Where: {{3}}
 *   Button:    "Visit website" (URL, dynamic)
 *              https://domnine.com/events/{{1}}
 *   Also add Meta's "Marketing opt-out" quick-reply button ("Stop
 *   promotions"), so people can stop WhatsApp alerts from the chat.
 *
 * Server-only.
 * ========================================================================== */

const GRAPH_VERSION = process.env.WHATSAPP_API_VERSION || "v23.0";

/**
 * Turns what people type into the international digits-only form WhatsApp
 * wants, or null when it can't be a phone number.
 *   "0801 234 5678"   → "2348012345678"   (Nigerian local format)
 *   "+234 801 234 5678" → "2348012345678"
 *   "+44 7700 900123" → "447700900123"
 */
export function normalizeWhatsappNumber(input: string | null | undefined): string | null {
  const raw = (input ?? "").trim();
  if (!raw) return null;
  let digits = raw.replace(/[^\d]/g, "");
  if (raw.startsWith("00")) digits = digits.slice(2); // 00234… → 234…
  if (digits.length === 11 && digits.startsWith("0")) digits = `234${digits.slice(1)}`; // 0801… → 234801…
  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

export type WhatsappAlert = {
  to: string; // digits only
  title: string;
  when: string;
  venue: string;
  slug: string;
};

/** WhatsApp caps each template parameter; keep them short and on one line. */
function param(text: string, max = 120) {
  return text.replace(/\s+/g, " ").trim().slice(0, max) || "-";
}

/** Sends one WhatsApp alert. Never throws; returns an error message or null. */
export async function sendWhatsappAlert(a: WhatsappAlert): Promise<string | null> {
  if (!whatsappAlertsEnabled()) return "WhatsApp alerts are switched off";

  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: a.to,
        type: "template",
        template: {
          name: process.env.WHATSAPP_TEMPLATE_NAME || "new_event_alert",
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: param(a.title) },
                { type: "text", text: param(a.when) },
                { type: "text", text: param(a.venue) },
              ],
            },
            // Fills the {{1}} at the end of the button's URL with the event's slug.
            { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: a.slug }] },
          ],
        },
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[domnine] WhatsApp alert failed", res.status, body.slice(0, 300));
      return `WhatsApp API ${res.status}`;
    }
    return null;
  } catch (err) {
    console.error("[domnine] WhatsApp alert failed", err);
    return "WhatsApp request failed";
  }
}
