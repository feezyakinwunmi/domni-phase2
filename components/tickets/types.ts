export interface TicketExtraField {
  label: string;
  value: string;
}

export interface TicketRenderData {
  eventName: string;
  attendeeName: string;
  ticketType: string;
  date: string;
  venue: string;
  qr: string;
  ticketNumber?: string | null;
  photoUrl?: string | null;
  /** Logos of confirmed partners whose package includes "logo on tickets". */
  sponsorLogos?: string[];
  extraFields?: TicketExtraField[];
}

export type ParticleVariant = "none" | "dots" | "geometric" | "confetti" | "waves" | "stars";
export type TicketFont = "default" | "serif" | "mono" | "display";
export type TicketFinish = "none" | "gloss" | "foil" | "grain";
import type { StageEffect } from "@/components/stage/Stage";
export type { StageEffect };

export interface TicketCustomization {
  logoUrl?: string;
  accentColor?: string;
  secondaryColor?: string;
  particleOverlay?: ParticleVariant;
  fontStyle?: TicketFont;
  finish?: TicketFinish;
  /** Replaces the small eyebrow text, e.g. "Admit One", "Backstage", "Founders Circle". */
  headline?: string;
  footerNote?: string;
  showDate?: boolean;
  showVenue?: boolean;
  showExtraFields?: boolean;
  showTicketNumber?: boolean;
  /** Ticket page backdrop. Defaults to "float". */
  stageEffect?: StageEffect;
  /** Big floating line on the ticket page. Defaults to "You're in". */
  stageMessage?: string;
}

export type TicketTemplateProps = {
  data: TicketRenderData;
  customization?: TicketCustomization;
};
