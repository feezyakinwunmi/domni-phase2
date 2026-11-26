import type { Metadata, Viewport } from "next";
import { Geist, JetBrains_Mono, Playfair_Display } from "next/font/google";
import { NavProgress } from "@/components/ui/nav-progress";
import "./globals.css";

// One interface family. Geist covers both body and headings.
const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

// Ticket codes and figures. Not needed for first paint.
const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  preload: false,
});

// Only used by a few ticket designs.
const serif = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
  preload: false,
});

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://domnine.com").replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "DOMNINE",
  openGraph: { siteName: "DOMNINE", type: "website", url: "/" },
  title: "DOMNINE — Tickets, registration and voting for events",
  icons: { icon: "/favicon.ico" },
  description:
    "Sell tickets, take registrations, run paid voting and sell sponsorship for concerts, conferences, weddings, award shows and community events. Your share is paid straight to your bank account.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B0E1A",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geist.variable} ${mono.variable} ${serif.variable}`}>
      <body>
        <NavProgress />
        {children}
      </body>
    </html>
  );
}
