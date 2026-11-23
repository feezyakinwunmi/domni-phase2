"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ensureProfile } from "@/lib/profile";

export type ActionState = {
  error?: string;
  success?: string;
  /** Echoed back so the form keeps what the user typed after an error. */
  values?: Record<string, string>;
  /** Login only: the account exists but the email isn't confirmed yet. */
  unconfirmed?: boolean;
} | null;

/** The site's own origin, so email links work in dev, previews and production. */
async function siteOrigin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Only same-site paths, so `?redirectedFrom=https://evil.com` can't bounce users away. */
function safeNext(value: FormDataEntryValue | string | null | undefined, fallback = "/dashboard") {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : fallback;
}

/** Supabase error text is technical; turn the common ones into plain advice. */
function authMessage(message: string | undefined, fallback: string) {
  const m = (message ?? "").toLowerCase();
  if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes"))
    return "Too many attempts. Wait a minute, then try again.";
  if (m.includes("already registered") || m.includes("already exists"))
    return "An account with this email already exists. Log in instead.";
  if (m.includes("database error")) return "We couldn't create your account right now. Please try again in a moment.";
  if (m.includes("password") && m.includes("weak")) return "Choose a stronger password with letters and numbers.";
  if (m.includes("fetch") || m.includes("network") || m.includes("timed out"))
    return "We couldn't reach the server. Check your connection and try again.";
  if (m.includes("expired") || m.includes("invalid") && m.includes("link")) return "This link has expired. Request a new one.";
  return fallback;
}

const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120, "That name is too long"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(8, "Use at least 8 characters for your password").max(72, "That password is too long"),
  role: z.enum(["ATTENDEE", "ORGANIZER"]),
});

export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    role: String(formData.get("role") ?? "ATTENDEE"),
  };
  const parsed = signUpSchema.safeParse({ ...values, password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { full_name: parsed.data.fullName, role: parsed.data.role },
        emailRedirectTo: `${await siteOrigin()}/auth/callback`,
      },
    });

    if (error) return { error: authMessage(error.message, error.message), values };

    // Supabase hides existing accounts by returning a user with no identities.
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      return { error: "An account with this email already exists. Log in instead.", values };
    }

    // Email confirmation turned off in Supabase: the user is signed in already.
    if (data.session && data.user?.email_confirmed_at) {
      await ensureProfile(data.user);
      revalidatePath("/", "layout");
      redirect("/dashboard");
    }

    return { success: parsed.data.email };
  } catch (err) {
    if (isRedirect(err)) throw err;
    console.error("signUp failed", err);
    return { error: "We couldn't reach the server. Check your connection and try again.", values };
  }
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = loginSchema.safeParse({ email: values.email, password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };

  const next = safeNext(formData.get("next"));
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes("not confirmed")) {
        return {
          error: "Confirm your email first. We can send the confirmation link again.",
          unconfirmed: true,
          values,
        };
      }
      if (m.includes("invalid login") || m.includes("invalid credentials")) {
        return { error: "That email and password don't match. Try again or reset your password.", values };
      }
      return { error: authMessage(error.message, "We couldn't log you in. Please try again."), values };
    }

    if (data.user && !data.user.email_confirmed_at) {
      await supabase.auth.signOut();
      return { error: "Confirm your email first. We can send the confirmation link again.", unconfirmed: true, values };
    }
    if (data.user) await ensureProfile(data.user);
  } catch (err) {
    console.error("login failed", err);
    return { error: "We couldn't reach the server. Check your connection and try again.", values };
  }

  revalidatePath("/", "layout");
  redirect(next);
}

const emailSchema = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email address") });

export async function resendConfirmation(email: string): Promise<ActionState> {
  const parsed = emailSchema.safeParse({ email });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: parsed.data.email,
      options: { emailRedirectTo: `${await siteOrigin()}/auth/callback` },
    });
    if (error) return { error: authMessage(error.message, "We couldn't send the email. Try again in a minute.") };
    return { success: `We sent a new confirmation link to ${parsed.data.email}.` };
  } catch {
    return { error: "We couldn't reach the server. Check your connection and try again." };
  }
}

export async function requestPasswordReset(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = emailSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };

  try {
    const supabase = await createClient();
    // The link lands on /auth/callback, which exchanges the code for a session
    // and then opens the reset form. Without that step updateUser has no session.
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${await siteOrigin()}/auth/callback?next=/reset-password`,
    });
    if (error) return { error: authMessage(error.message, "We couldn't send the email. Try again in a minute."), values };
  } catch {
    return { error: "We couldn't reach the server. Check your connection and try again.", values };
  }
  // Same answer whether or not the account exists, so emails can't be probed.
  return { success: parsed.data.email };
}

const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters for your password").max(72, "That password is too long"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { message: "The two passwords don't match", path: ["confirmPassword"] });

export async function resetPassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "This reset link has expired. Request a new one from the log in page." };

    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      if (error.message.toLowerCase().includes("different from the old"))
        return { error: "Choose a password you haven't used before." };
      return { error: authMessage(error.message, "We couldn't update your password. Please try again.") };
    }
    // They're signed in with the new password; sign out so they log in fresh.
    await supabase.auth.signOut();
  } catch {
    return { error: "We couldn't reach the server. Check your connection and try again." };
  }
  redirect("/login?reset=success");
}

export async function signOut() {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Cookies are cleared either way below by the redirect + middleware.
  }
  revalidatePath("/", "layout");
  redirect("/login");
}

function isRedirect(err: unknown) {
  return typeof err === "object" && err !== null && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_REDIRECT");
}
