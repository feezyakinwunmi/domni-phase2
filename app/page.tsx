import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";
import { EventKinds } from "@/components/landing/EventKinds";
import { Features } from "@/components/landing/Features";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { EventShowcase } from "@/components/landing/EventShowcase";
import { VotingShowcase } from "@/components/landing/VotingShowcase";
import { Pricing } from "@/components/landing/Pricing";
import { FAQ } from "@/components/landing/FAQ";
import { ClosingCta } from "@/components/landing/ClosingCta";
import { Footer } from "@/components/landing/Footer";

// Upcoming events change through the day; rebuild the page at most every 5 minutes.
export const revalidate = 300;

export default function Home() {
  return (
    <main>
      <Navbar />
      <Hero />
      <EventKinds />
      <Features />
      <HowItWorks />
      <EventShowcase />
      <VotingShowcase />
      <Pricing />
      <FAQ />
      <ClosingCta />
      <Footer />
    </main>
  );
}
