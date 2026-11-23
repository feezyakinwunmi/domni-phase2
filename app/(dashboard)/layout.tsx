import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAdmin } from "@/lib/admin";
import { ensureProfile } from "@/lib/profile";
import { DashboardShell } from "@/components/organizer/DashboardShell";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [found, admin] = await Promise.all([
    prisma.profile.findUnique({ where: { id: user.id }, select: { fullName: true, email: true, plan: true } }),
    getAdmin(),
  ]);

  // Covers accounts whose profile row was never created by the signup trigger.
  const profile = found ?? (await ensureProfile(user));
  const email = profile?.email ?? user.email ?? "";
  return (
    <DashboardShell
      user={{
        id: user.id,
        name: profile?.fullName || email.split("@")[0] || "Organizer",
        email,
        plan: profile?.plan ?? "FREE",
        isAdmin: !!admin,
      }}
    >
      {children}
    </DashboardShell>
  );
}
