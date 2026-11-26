import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in — DOMNINE" };

const NOTICES: Record<string, { tone: "error" | "success"; text: string }> = {
  link_expired: { tone: "error", text: "That link has expired or was already used. Log in, or request a new link." },
  auth_callback_failed: { tone: "error", text: "That link has expired or was already used. Log in, or request a new link." },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectedFrom?: string; reset?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const notice =
    sp.reset === "success"
      ? { tone: "success" as const, text: "Password updated. Log in with your new password." }
      : sp.error
        ? NOTICES[sp.error] ?? { tone: "error" as const, text: "Something went wrong. Please log in again." }
        : null;

  return <LoginForm next={sp.redirectedFrom ?? ""} notice={notice} />;
}
