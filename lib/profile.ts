import type { User } from "@supabase/supabase-js";
import { prisma } from "@/lib/prisma";

/**
 * Makes sure a profiles row exists for a signed-in Supabase user.
 * The database trigger normally creates it, but if the trigger is missing or
 * failed, events and tickets can't reference the user, so we fill the gap here.
 * Never changes the role of an existing profile.
 */
export async function ensureProfile(user: User) {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const role = meta.role === "ORGANIZER" ? "ORGANIZER" : "ATTENDEE";
  const fullName = typeof meta.full_name === "string" ? meta.full_name.slice(0, 120) : null;
  const email = (user.email ?? "").toLowerCase();
  if (!email) return null;

  try {
    return await prisma.profile.upsert({
      where: { id: user.id },
      update: {},
      create: { id: user.id, email, fullName, role },
      select: { id: true, fullName: true, email: true, plan: true, role: true },
    });
  } catch (err) {
    // Another profile already holds this email (old account). Don't block sign-in.
    console.error("ensureProfile failed", err);
    return null;
  }
}
