"use server";

import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { ActionResult } from "@/lib/errors";
import { alertTablesReady } from "@/lib/alerts/tables";
import { emailAlertsConfigured, LINK_EMAIL_COOLDOWN_MS } from "@/lib/alerts/config";
import { cleanKeys } from "@/lib/alerts/options";
import { normalizeWhatsappNumber } from "@/lib/alerts/whatsapp";
import { sendConfirmEmail, sendManageEmail } from "@/lib/alerts/email";
import { followingLine } from "@/lib/alerts/sender";
import { subscriberByToken } from "@/lib/alerts/queries";

/* ==========================================================================
 * NEW-EVENT ALERTS: WHAT THE PUBLIC PAGES CAN DO
 *
 *   subscribeToAlerts     the sign-up form on /alerts
 *   updateAlertPrefs      the "manage" page (needs the secret token)
 *   unsubscribeFromAlerts the unsubscribe button (needs the token)
 *   resubscribeToAlerts   "turn alerts back on" (needs the token)
 *
 * PRIVACY RULES THESE FOLLOW
 *   - The sign-up form always answers the same "check your inbox", so it
 *     can't be used to find out whether an address is signed up.
 *   - It never changes an existing subscription. A new address waits for
 *     its owner to click the confirm link; a known address is sent a
 *     "manage" link instead.
 *   - Confirm/manage emails to one address are spaced at least 10 minutes
 *     apart, so the form can't flood anyone's inbox.
 * ========================================================================== */

/** The exact sentences people agree to. Saved with each subscription as proof. */
const EMAIL_CONSENT =
  "Email me when a new event is published on Domnine that matches the cities and kinds of event I picked. I can unsubscribe at any time.";
const WHATSAPP_CONSENT = "Also send these alerts to my WhatsApp number. I can stop them at any time.";

/** Same answer whatever happened, so nobody learns who is signed up. */
const CHECK_INBOX = "Check your inbox. We've sent you a link to finish setting up your alerts.";

/** At most this many new sign-ups per 10 minutes across the whole site. */
const SIGNUP_BURST_LIMIT = 60;

const newToken = () => randomBytes(24).toString("base64url");

const prefsSchema = z.object({
  cities: z.array(z.string()).max(60).default([]),
  categories: z.array(z.string()).max(60).default([]),
  whatsappOptIn: z.boolean().default(false),
  whatsappNumber: z.string().max(30).optional().default(""),
});

const signupSchema = prefsSchema.extend({
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
  consent: z.literal(true, { errorMap: () => ({ message: "Tick the box to agree to receive alerts" }) }),
  /** Honeypot: a hidden field people never see. Bots fill it in. */
  website: z.string().max(200).optional().default(""),
});

export type AlertPrefsInput = z.input<typeof prefsSchema>;
export type AlertSignupInput = z.input<typeof signupSchema>;

/** Validates the WhatsApp part of a form. */
function whatsappFields(optIn: boolean, number: string) {
  if (!optIn) return { ok: true as const, whatsappOptIn: false, whatsappNumber: normalizeWhatsappNumber(number) };
  const normalized = normalizeWhatsappNumber(number);
  if (!normalized) return { ok: false as const, error: "Enter your WhatsApp number, e.g. 0801 234 5678 or +234 801 234 5678" };
  return { ok: true as const, whatsappOptIn: true, whatsappNumber: normalized };
}

/* --------------------------------------------------------------------------
 * Sign up
 * ------------------------------------------------------------------------ */

export async function subscribeToAlerts(input: AlertSignupInput): Promise<ActionResult<{ message: string }>> {
  try {
    if (!(await alertTablesReady()) || !emailAlertsConfigured()) {
      return { ok: false, error: "Event alerts are almost ready. Please try again in a little while." };
    }

    const parsed = signupSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
    const data = parsed.data;

    // Bots fill the hidden field. Pretend it worked and do nothing.
    if (data.website) return { ok: true, message: CHECK_INBOX };

    const wa = whatsappFields(data.whatsappOptIn, data.whatsappNumber);
    if (!wa.ok) return { ok: false, error: wa.error };

    const cities = cleanKeys(data.cities);
    const categories = cleanKeys(data.categories);
    const consentText = wa.whatsappOptIn ? `${EMAIL_CONSENT} ${WHATSAPP_CONSENT}` : EMAIL_CONSENT;
    const now = new Date();
    const coolingDown = (last: Date | null) => Boolean(last && now.getTime() - last.getTime() < LINK_EMAIL_COOLDOWN_MS);

    const existing = await prisma.alertSubscriber.findUnique({ where: { email: data.email } });

    // --- A brand-new address: save as PENDING and send the confirm link.
    if (!existing) {
      const recent = await prisma.alertSubscriber.count({
        where: { createdAt: { gte: new Date(now.getTime() - LINK_EMAIL_COOLDOWN_MS) } },
      });
      if (recent >= SIGNUP_BURST_LIMIT) {
        return { ok: false, error: "Lots of people are signing up right now. Please try again in a few minutes." };
      }

      const created = await prisma.alertSubscriber.create({
        data: {
          email: data.email,
          cities,
          categories,
          whatsappOptIn: wa.whatsappOptIn,
          whatsappNumber: wa.whatsappNumber,
          token: newToken(),
          consentText,
          consentAt: now,
          lastLinkEmailAt: now,
        },
      });
      await sendConfirmEmail(created.email, created.token, followingLine(created));
      return { ok: true, message: CHECK_INBOX };
    }

    // --- Signed up but never confirmed: take the new choices (nothing has
    // been sent to them yet) and send the confirm link again.
    if (existing.status === "PENDING") {
      if (coolingDown(existing.lastLinkEmailAt)) return { ok: true, message: CHECK_INBOX };
      const updated = await prisma.alertSubscriber.update({
        where: { id: existing.id },
        data: {
          cities,
          categories,
          whatsappOptIn: wa.whatsappOptIn,
          whatsappNumber: wa.whatsappNumber,
          consentText,
          consentAt: now,
          lastLinkEmailAt: now,
        },
      });
      await sendConfirmEmail(updated.email, updated.token, followingLine(updated));
      return { ok: true, message: CHECK_INBOX };
    }

    // --- Already active or unsubscribed: change NOTHING here. Send the
    // owner a link to manage it themselves.
    if (!coolingDown(existing.lastLinkEmailAt)) {
      await prisma.alertSubscriber.update({ where: { id: existing.id }, data: { lastLinkEmailAt: now } });
      await sendManageEmail(existing.email, existing.token);
    }
    return { ok: true, message: CHECK_INBOX };
  } catch (err) {
    console.error("[domnine] alert sign-up failed", err);
    return { ok: false, error: "We couldn't save that just now. Please try again." };
  }
}

/* --------------------------------------------------------------------------
 * Confirm (the link in the confirm email). Used by app/alerts/confirm.
 * ------------------------------------------------------------------------ */

export async function confirmAlerts(token: string): Promise<"confirmed" | "already" | "invalid"> {
  const sub = await subscriberByToken(token);
  if (!sub) return "invalid";
  if (sub.status === "ACTIVE") return "already";
  // Clicking the confirm link also turns alerts back on after an unsubscribe:
  // only the owner of the inbox has this link.
  await prisma.alertSubscriber.update({
    where: { id: sub.id },
    data: { status: "ACTIVE", confirmedAt: sub.confirmedAt ?? new Date(), unsubscribedAt: null },
  });
  return "confirmed";
}

/* --------------------------------------------------------------------------
 * Manage page actions (all need the secret token from an email link)
 * ------------------------------------------------------------------------ */

export async function updateAlertPrefs(token: string, input: AlertPrefsInput): Promise<ActionResult> {
  try {
    const sub = await subscriberByToken(token);
    if (!sub) return { ok: false, error: "This link has expired or is incomplete." };

    const parsed = prefsSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };

    const wa = whatsappFields(parsed.data.whatsappOptIn, parsed.data.whatsappNumber);
    if (!wa.ok) return { ok: false, error: wa.error };

    // Turning WhatsApp on is a new consent; record the sentence they agreed to.
    const consentText = wa.whatsappOptIn ? `${EMAIL_CONSENT} ${WHATSAPP_CONSENT}` : EMAIL_CONSENT;

    await prisma.alertSubscriber.update({
      where: { id: sub.id },
      data: {
        cities: cleanKeys(parsed.data.cities),
        categories: cleanKeys(parsed.data.categories),
        whatsappOptIn: wa.whatsappOptIn,
        whatsappNumber: wa.whatsappOptIn ? wa.whatsappNumber : null,
        ...(consentText !== sub.consentText ? { consentText, consentAt: new Date() } : {}),
      },
    });
    return { ok: true };
  } catch (err) {
    console.error("[domnine] alert preferences update failed", err);
    return { ok: false, error: "We couldn't save that just now. Please try again." };
  }
}

/** Stops every alert to this address. Used by the page, the button and the one-click API. */
export async function unsubscribeFromAlerts(token: string): Promise<ActionResult> {
  try {
    const sub = await subscriberByToken(token);
    if (!sub) return { ok: false, error: "This link has expired or is incomplete." };
    if (sub.status !== "UNSUBSCRIBED") {
      await prisma.alertSubscriber.update({
        where: { id: sub.id },
        data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() },
      });
    }
    return { ok: true };
  } catch (err) {
    console.error("[domnine] alert unsubscribe failed", err);
    return { ok: false, error: "We couldn't do that just now. Please try again." };
  }
}

/** Turns alerts back on, from the manage or unsubscribe page. */
export async function resubscribeToAlerts(token: string): Promise<ActionResult> {
  try {
    const sub = await subscriberByToken(token);
    if (!sub) return { ok: false, error: "This link has expired or is incomplete." };
    await prisma.alertSubscriber.update({
      where: { id: sub.id },
      data: { status: "ACTIVE", unsubscribedAt: null, confirmedAt: sub.confirmedAt ?? new Date() },
    });
    return { ok: true };
  } catch (err) {
    console.error("[domnine] alert resubscribe failed", err);
    return { ok: false, error: "We couldn't do that just now. Please try again." };
  }
}
