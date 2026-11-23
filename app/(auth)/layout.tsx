import type { Metadata } from "next";
import { AuthSidePanel } from "@/components/auth/AuthSidePanel";
import { Logo } from "@/components/brand/Logo";

export const metadata: Metadata = { robots: { index: false } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] bg-white">
      <div className="flex flex-1 flex-col px-4 py-6 sm:px-6">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[380px]">{children}</div>
        </div>
      </div>
      <AuthSidePanel />
    </div>
  );
}
