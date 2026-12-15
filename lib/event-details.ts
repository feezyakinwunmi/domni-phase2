import { z } from "zod";

/**
 * Organizer-editable labels and extra info for an event, stored in the
 * `events.details` JSON column. Every visible label on the public page and
 * checkout form comes from here, so "School" can become "Organization",
 * "Church", "Company"… without code changes.
 */
/** "Unlimited" tickets are stored as the largest quantity the form accepts. */
export const UNLIMITED_QUANTITY = 1_000_000;
export const isUnlimitedQuantity = (quantity: number) => quantity >= UNLIMITED_QUANTITY;

/** Total capacity across ticket types, or null when any of them is unlimited. */
export function totalCapacity(ticketTypes: { quantity: number }[]): number | null {
  if (ticketTypes.some((t) => isUnlimitedQuantity(t.quantity))) return null;
  return ticketTypes.reduce((n, t) => n + t.quantity, 0);
}

export const eventExtraSchema = z.object({
  id: z.string(),
  label: z.string().trim().min(1, "Give this detail a label").max(60),
  value: z.string().trim().min(1, "Fill in this detail or remove it").max(300),
});

export const eventDetailsSchema = z.object({
  hostLabel: z.string().trim().max(40).default("School"),
  venueLabel: z.string().trim().max(40).default("Venue"),
  nameLabel: z.string().trim().max(40).default("Full Name"),
  emailLabel: z.string().trim().max(40).default("Email"),
  partnerTabLabel: z.string().trim().max(40).default("Partner with us"),
  /** Show "N tickets left" to buyers. Off by default; "Sold out" always shows. */
  showRemaining: z.boolean().default(false),
  /**
   * Each email can register for this event only once, across ALL ticket
   * types. On by default, because a repeat registration is almost always a
   * mistake (or someone grabbing extra free tickets). One order can still
   * hold several tickets; this only stops a SECOND order from the same email.
   * Organizers can switch it off, e.g. for events where people buy again.
   * Enforced in lib/actions/tickets.ts by the event_registrations table.
   */
  oneRegistrationPerEmail: z.boolean().default(true),
  /** Who pays DOMN9's and Paystack's fees on ticket sales. */
  feesPaidBy: z.enum(["organizer", "buyer"]).default("organizer"),
  /** Animated backdrop behind the flyer at the top of the event page. */
  heroEffect: z.enum(["float", "confetti", "orbit", "still"]).default("float"),
  /** Optional line that floats under the title, e.g. "The biggest party of the year". */
  heroTagline: z.string().trim().max(80).default(""),
  extras: z.array(eventExtraSchema).max(20).default([]),
  /**
   * NEW-EVENT ALERTS (see lib/alerts/*).
   * City the event happens in, e.g. "Lagos", or "Online". Empty = not set;
   * the alert code then tries to spot a known city in the venue text.
   */
  city: z.string().trim().max(60).default(""),
  /** Kind of event, e.g. "Music & concerts". Empty = not set. */
  category: z.string().trim().max(60).default(""),
  /**
   * When the event is published for the first time, email the people who
   * follow its city and kind of event. On by default; organizers switch it
   * off for private or internal events.
   */
  announceToSubscribers: z.boolean().default(true),
});

export type EventDetails = z.infer<typeof eventDetailsSchema>;
export type EventExtra = z.infer<typeof eventExtraSchema>;

export const DEFAULT_EVENT_DETAILS: EventDetails = {
  hostLabel: "School",
  venueLabel: "Venue",
  nameLabel: "Full Name",
  emailLabel: "Email",
  partnerTabLabel: "Partner with us",
  showRemaining: false,
  oneRegistrationPerEmail: true,
  feesPaidBy: "organizer",
  heroEffect: "float",
  heroTagline: "",
  extras: [],
  city: "",
  category: "",
  announceToSubscribers: true,
};

/** Never throws — bad/missing JSON falls back to defaults. */
export function parseEventDetails(raw: unknown): EventDetails {
  const parsed = eventDetailsSchema.safeParse(raw ?? {});
  if (!parsed.success) return DEFAULT_EVENT_DETAILS;
  const d = parsed.data;
  return {
    ...d,
    hostLabel: d.hostLabel || DEFAULT_EVENT_DETAILS.hostLabel,
    venueLabel: d.venueLabel || DEFAULT_EVENT_DETAILS.venueLabel,
    nameLabel: d.nameLabel || DEFAULT_EVENT_DETAILS.nameLabel,
    emailLabel: d.emailLabel || DEFAULT_EVENT_DETAILS.emailLabel,
    partnerTabLabel: d.partnerTabLabel || DEFAULT_EVENT_DETAILS.partnerTabLabel,
  };
}

export const HOST_LABEL_PRESETS = [
  "School",
  "Organization",
  "Company",
  "Church",
  "Mosque",
  "Club",
  "Community",
  "Department",
  "Faculty",
  "Association",
  "Brand",
  "Hosted by",
] as const;

export const VENUE_LABEL_PRESETS = ["Venue", "Location", "Address", "Hall", "Online link", "Meeting point"] as const;

export const EXTRA_DETAIL_PRESETS = [
  "Dress code",
  "Age limit",
  "Theme",
  "Parking",
  "Contact",
  "Hashtag",
  "Gate opens",
  "Speakers",
  "Sponsors",
] as const;

// ---------------------------------------------------------------------------
// Registration (checkout) form fields
// ---------------------------------------------------------------------------

export const FIELD_TYPES = [
  "text",
  "textarea",
  "email",
  "phone",
  "number",
  "date",
  "url",
  "select",
  "radio",
  "checkbox",
  "photo",
  "linked",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: "Short answer",
  textarea: "Paragraph",
  email: "Email",
  phone: "Phone",
  number: "Number",
  date: "Date",
  url: "Link",
  select: "Dropdown",
  radio: "Single choice",
  checkbox: "Multiple choice",
  photo: "Photo upload",
  linked: "Linked dropdowns",
};

export const CHOICE_TYPES: readonly FieldType[] = ["select", "radio", "checkbox", "linked"];

/**
 * "Linked dropdowns": pick a group, then one of its options (e.g. Zone → Parish).
 * Each option is stored as "Group / Option"; the answer is that same string.
 * The placeholder names the two levels, e.g. "Zone / Parish".
 */
export const LINK_SEP = " / ";

export function groupLinkedOptions(options: string[]) {
  const groups: { group: string; items: { label: string; value: string }[] }[] = [];
  for (const value of options) {
    const at = value.indexOf(LINK_SEP);
    if (at < 0) continue;
    const group = value.slice(0, at).trim();
    const label = value.slice(at + LINK_SEP.length).trim();
    if (!group || !label) continue;
    let g = groups.find((x) => x.group === group);
    if (!g) groups.push((g = { group, items: [] }));
    g.items.push({ label, value });
  }
  return groups;
}

/**
 * A group named "Other" lets people type their own answer instead of picking one.
 *
 * Two ways an organizer can set it up:
 *
 *   1. ONE "Other" line (the original behaviour), e.g.
 *        Other / My parish isn't listed
 *      Picking "Other" in the first dropdown swaps the second dropdown for a
 *      text box straight away.
 *
 *   2. SEVERAL "Other" lines, e.g.
 *        Other / The Praise Parish
 *        Other / Freedom's Ark
 *        Other / My parish isn't listed
 *      Picking "Other" shows those parishes in the second dropdown. The line
 *      that says "not listed" (see isTypeOwnLabel) becomes the choice that
 *      opens the text box. If no line says that, the form adds one itself,
 *      so people can always type their own.
 *
 * Either way the stored answer is "Other / <what they picked or typed>".
 */
export const LINK_OTHER = "Other";

/** The second-dropdown choice that opens the text box, when the form has to add it. */
export const LINK_TYPE_OWN_DEFAULT = "Not listed, I'll type it";

/** "My parish isn't listed", "Not listed", "Type my own"… → the type-your-own choice. */
export function isTypeOwnLabel(label: string) {
  return /\b(isn[’']?t|not)\s+listed\b|\btype\b/i.test(label);
}

/**
 * Splits the "Other" group into the parishes people can pick and the label of
 * the choice that opens the text box. `null` when the event has no "Other" group.
 */
export function linkedOtherSetup(options: string[]) {
  const other = groupLinkedOptions(options).find((g) => g.group === LINK_OTHER);
  if (!other) return null;

  // Original single-line setup: no picks, go straight to the text box.
  if (other.items.length === 1) return { picks: [], typeOwnLabel: other.items[0].label, singleLine: true };

  const typeOwn = other.items.find((i) => isTypeOwnLabel(i.label));
  return {
    picks: other.items.filter((i) => i !== typeOwn),
    typeOwnLabel: typeOwn?.label ?? LINK_TYPE_OWN_DEFAULT,
    singleLine: false,
  };
}

/**
 * For an answer in the "Other" group, the text after "Other / ".
 * `null` when the answer isn't in the "Other" group (or the event has none).
 * A picked parish like "Other / Freedom's Ark" also returns its text, which
 * is fine: the validator treats any non-empty "Other" answer as valid.
 */
export function linkedOtherText(options: string[], value: string) {
  const prefix = `${LINK_OTHER}${LINK_SEP}`;
  if (!value.startsWith(prefix) || !options.some((o) => o.startsWith(prefix))) return null;
  return value.slice(prefix.length);
}

// ---------------------------------------------------------------------------
// Removed ("retired") form fields
// ---------------------------------------------------------------------------

/**
 * When an organizer removes a question that people have ALREADY answered,
 * we don't delete it (deleting would cascade and erase those answers).
 * Instead its `fieldType` column is set to this value: the question leaves
 * the public form and the form builder, but the answers stay and still show
 * in the attendee list and exports.
 *
 * `type` keeps the original kind ("radio", "text"…) so answers still render
 * the same way. Questions nobody answered yet are deleted as before.
 */
export const RETIRED_FIELD_TYPE = "retired";

/** Prisma `where` for the questions that are still on the form. */
export const ACTIVE_FIELD_WHERE = { NOT: { fieldType: RETIRED_FIELD_TYPE } };

export function isRetiredField(field: { fieldType?: string | null }) {
  return field.fieldType === RETIRED_FIELD_TYPE;
}

export function linkedLevelNames(placeholder?: string | null): [string, string] {
  const [a, b] = (placeholder ?? "").split("/").map((s) => s.trim());
  return [a || "Group", b || "Option"];
}

export function isChoiceType(type: string) {
  return (CHOICE_TYPES as readonly string[]).includes(type);
}

export interface FieldPreset {
  key: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  options?: string[];
  group: "basic" | "people" | "logistics";
}

export const FIELD_PRESETS: FieldPreset[] = [
  // basic building blocks
  { key: "text", label: "Short answer", type: "text", group: "basic" },
  { key: "textarea", label: "Paragraph", type: "textarea", group: "basic" },
  { key: "number", label: "Number", type: "number", group: "basic" },
  { key: "date", label: "Date", type: "date", group: "basic" },
  { key: "select", label: "Dropdown", type: "select", options: ["Option 1", "Option 2"], group: "basic" },
  { key: "radio", label: "Single choice", type: "radio", options: ["Yes", "No"], group: "basic" },
  { key: "checkbox", label: "Multiple choice", type: "checkbox", options: ["Option 1", "Option 2"], group: "basic" },
  { key: "url", label: "Link", type: "url", placeholder: "https://", group: "basic" },
  {
    key: "linked",
    label: "Linked dropdowns",
    type: "linked",
    placeholder: "Zone / Parish",
    options: ["Zone 1 / Parish A", "Zone 1 / Parish B", "Zone 2 / Parish C"],
    group: "basic",
  },
  // people
  { key: "photo", label: "Profile photo", type: "photo", placeholder: "A clear photo of your face — it appears on your ticket", group: "people" },
  { key: "phone", label: "Phone number", type: "phone", placeholder: "080…", group: "people" },
  { key: "gender", label: "Gender", type: "select", options: ["Male", "Female", "Prefer not to say"], group: "people" },
  { key: "organization", label: "Organization", type: "text", placeholder: "Where do you work or study?", group: "people" },
  { key: "school", label: "School", type: "text", placeholder: "e.g. University of Lagos", group: "people" },
  { key: "department", label: "Department", type: "text", group: "people" },
  { key: "matric", label: "Matric number", type: "text", group: "people" },
  { key: "level", label: "Level", type: "select", options: ["100", "200", "300", "400", "500", "Postgraduate"], group: "people" },
  { key: "job", label: "Job title", type: "text", group: "people" },
  { key: "dob", label: "Date of birth", type: "date", group: "people" },
  { key: "socials", label: "Instagram handle", type: "text", placeholder: "@", group: "people" },
  // logistics
  { key: "tshirt", label: "T-shirt size", type: "select", options: ["S", "M", "L", "XL", "XXL"], group: "logistics" },
  { key: "dietary", label: "Dietary needs", type: "checkbox", options: ["Vegetarian", "Halal", "No nuts", "None"], group: "logistics" },
  { key: "emergency", label: "Emergency contact", type: "phone", group: "logistics" },
  { key: "referral", label: "How did you hear about us?", type: "select", options: ["Instagram", "X / Twitter", "WhatsApp", "A friend", "Other"], group: "logistics" },
  { key: "accessibility", label: "Accessibility needs", type: "textarea", group: "logistics" },
];

export interface RegistrationFieldDef {
  id: string;
  label: string;
  type: string;
  placeholder?: string | null;
  required: boolean;
  options: string[];
}

/** Legacy rows stored options as an array; anything else becomes []. */
export function normalizeOptions(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String).map((s) => s.trim()).filter(Boolean);
  if (typeof raw === "string") return raw.split(",").map((s) => s.trim()).filter(Boolean);
  return [];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates attendee answers against the organizer's form definition.
 * Shared by the checkout modal (instant feedback) and the server (source of truth).
 * Keys of `answers` and of the returned errors are field ids; the built-in
 * name/email fields use the keys "__name" and "__email".
 */
export function validateRegistration(
  fields: RegistrationFieldDef[],
  input: { name: string; email: string; answers: Record<string, string> },
  labels: Pick<EventDetails, "nameLabel" | "emailLabel"> = DEFAULT_EVENT_DETAILS
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.name.trim()) errors.__name = `${labels.nameLabel} is required.`;
  else if (input.name.trim().length > 120) errors.__name = `${labels.nameLabel} is too long.`;

  if (!input.email.trim()) errors.__email = `${labels.emailLabel} is required.`;
  else if (!EMAIL_RE.test(input.email.trim())) errors.__email = "Enter a valid email address.";

  for (const field of fields) {
    const value = (input.answers[field.id] ?? "").trim();

    if (!value) {
      if (field.required) errors[field.id] = `${field.label} is required.`;
      continue;
    }

    if (value.length > 2000) {
      errors[field.id] = `${field.label} is too long.`;
      continue;
    }

    switch (field.type) {
      case "email":
        if (!EMAIL_RE.test(value)) errors[field.id] = "Enter a valid email address.";
        break;
      case "number":
        if (Number.isNaN(Number(value))) errors[field.id] = "Enter a number.";
        break;
      case "phone":
        if (!/^[+\d][\d\s()-]{6,19}$/.test(value)) errors[field.id] = "Enter a valid phone number.";
        break;
      case "photo":
        if (!isAttendeePhotoUrl(value)) errors[field.id] = "Upload the photo again.";
        break;
      case "url":
        if (!/^https?:\/\/\S+\.\S+/.test(value)) errors[field.id] = "Enter a full link starting with https://";
        break;
      case "select":
      case "radio":
        if (field.options.length && !field.options.includes(value)) errors[field.id] = "Pick one of the options.";
        break;
      case "linked":
        if (linkedOtherText(field.options, value) !== null) {
          if (!linkedOtherText(field.options, value)!.trim()) errors[field.id] = "Type your answer.";
        } else if (field.options.length && !field.options.includes(value)) {
          const [, second] = linkedLevelNames(field.placeholder);
          errors[field.id] = `Choose your ${second.toLowerCase()}.`;
        }
        break;
      case "checkbox": {
        const picked = value.split(",").map((s) => s.trim()).filter(Boolean);
        if (field.options.length && picked.some((p) => !field.options.includes(p))) {
          errors[field.id] = "Pick from the listed options.";
        }
        break;
      }
    }
  }

  return errors;
}

/** Only accept photos that went through our upload endpoint (not arbitrary URLs). */
export function isAttendeePhotoUrl(value: string) {
  return /^https:\/\/[^/]+\/storage\/v1\/object\/public\/attendee-photos\/[\w\-/.]+$/.test(value);
}

/** First photo answer, used as the ticket holder's picture. */
export function photoFromAnswers(fields: Pick<RegistrationFieldDef, "id" | "type">[], answers: Record<string, string>) {
  const field = fields.find((f) => f.type === "photo" && isAttendeePhotoUrl(answers[f.id] ?? ""));
  return field ? answers[field.id] : null;
}
