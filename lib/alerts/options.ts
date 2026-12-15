/* ==========================================================================
 * NEW-EVENT ALERTS: CITIES AND KINDS OF EVENT
 *
 * Shared by the organizer's event form (where an event gets its city and
 * kind), the public sign-up form on /alerts (where people pick what they
 * follow) and the sender (which matches the two).
 *
 * Everything is compared by KEY, never by the label people see:
 *   "Port Harcourt", " port  harcourt " and "PORT HARCOURT" all become the
 *   key "port-harcourt", so small typing differences can't stop a match.
 *
 * Safe to import from client components: no database or secrets here.
 * ========================================================================== */

/**
 * Cities offered in both forms. Organizers can still type any other city
 * (the field is a creatable select), and every city used on a published
 * event is added to the sign-up form automatically (see lib/alerts/queries.ts).
 */
export const CITY_PRESETS = [
  "Lagos",
  "Epe",
  "Ikorodu",
  "Lekki",
  "Ikeja",
  "Abuja",
  "Ibadan",
  "Port Harcourt",
  "Benin City",
  "Enugu",
  "Kano",
  "Kaduna",
  "Abeokuta",
  "Ilorin",
  "Owerri",
  "Uyo",
  "Calabar",
  "Jos",
  "Akure",
  "Osogbo",
  "Ile-Ife",
  "Warri",
  "Onitsha",
  "Online",
] as const;

/**
 * Kinds of event. These match the kinds shown on the homepage
 * (lib/photos.ts EVENT_KINDS) plus a few more people commonly follow.
 */
export const CATEGORY_PRESETS = [
  "Music & concerts",
  "Parties & nightlife",
  "Conferences & summits",
  "Tech & startups",
  "Business & networking",
  "Seminars & workshops",
  "Campus & school",
  "Worship & community",
  "Award nights & galas",
  "Festivals & outdoor",
  "Comedy & shows",
  "Arts & culture",
  "Sports & fitness",
  "Food & drink",
  "Charity & causes",
] as const;

/**
 * Turns a label into the key it is stored and matched by.
 *   "Port Harcourt"   → "port-harcourt"
 *   "Music & concerts"→ "music-concerts"
 * Returns "" for empty input.
 */
export function toKey(label: string): string {
  return label
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // drop accents
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

/** One choice in the sign-up form. */
export type AlertOption = { key: string; label: string };

/** Preset labels → options, in the order above. */
export const CITY_OPTIONS: AlertOption[] = CITY_PRESETS.map((label) => ({ key: toKey(label), label }));
export const CATEGORY_OPTIONS: AlertOption[] = CATEGORY_PRESETS.map((label) => ({ key: toKey(label), label }));

/**
 * Areas that sit inside a bigger city. An event in Epe is also an event in
 * Lagos, so someone who follows "Lagos" hears about it. (It does NOT work
 * the other way: following Epe doesn't bring every event in Lagos.)
 */
const PARENT_CITY: Record<string, string> = {
  epe: "lagos",
  ikorodu: "lagos",
  lekki: "lagos",
  ikeja: "lagos",
};

/** Adds the bigger city for any area key, e.g. ["epe"] → ["epe", "lagos"]. */
function withParents(keys: string[]): string[] {
  const out = new Set(keys);
  for (const k of keys) if (PARENT_CITY[k]) out.add(PARENT_CITY[k]);
  return [...out];
}

/**
 * Picks the one city key that best names where an event is, for the email's
 * subject line. A small area beats the big city it sits in, so an event in
 * "Epe, Lagos" reads "New event in Epe" rather than "New event in Lagos".
 * Falls back to the first key, or "" when we don't know the city at all.
 */
export function mostSpecificCityKey(keys: string[]): string {
  return keys.find((k) => PARENT_CITY[k]) ?? keys[0] ?? "";
}

/** Escapes text so it can sit inside a RegExp literally. */
function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");
}

/**
 * The city keys an event belongs to (usually one, sometimes two, e.g.
 * ["epe", "lagos"]).
 *
 *   1. The organizer's "City" field, when filled in.
 *   2. Otherwise, every preset city named in the venue text, e.g. the
 *      venue "Ora Estate, Mojoda, Epe, Lagos" counts as Epe AND Lagos.
 *   3. Otherwise [] (unknown): only people who follow "anywhere" get it,
 *      because we can't tell who is near it.
 */
export function eventCityKeys(city: string | null | undefined, venue: string | null | undefined): string[] {
  const fromField = toKey(city ?? "");
  if (fromField) return withParents([fromField]);

  const text = (venue ?? "").toLowerCase();
  if (!text.trim()) return [];

  const found: string[] = [];
  for (const label of CITY_PRESETS) {
    if (label === "Online") continue; // "online" inside a venue is too vague to trust
    // Whole words only, so "Jos" doesn't match inside "Josephine".
    const re = new RegExp(`(^|[^a-z])${escapeRegExp(label.toLowerCase())}([^a-z]|$)`);
    if (re.test(text)) found.push(toKey(label));
  }
  return withParents(found);
}

/** The kind-of-event key, or "" when the organizer didn't pick one. */
export function eventCategoryKey(category: string | null | undefined): string {
  return toKey(category ?? "");
}

/**
 * Cleans the keys someone picked in the sign-up form: drops empties and
 * repeats, and caps the list so a crafted request can't store thousands.
 */
export function cleanKeys(keys: unknown, max = 30): string[] {
  if (!Array.isArray(keys)) return [];
  const out = new Set<string>();
  for (const k of keys) {
    if (typeof k !== "string") continue;
    const key = toKey(k);
    if (key) out.add(key);
    if (out.size >= max) break;
  }
  return [...out];
}

/** Human label for a key, falling back to a tidy version of the key. */
export function labelForKey(key: string, options: AlertOption[]): string {
  const hit = options.find((o) => o.key === key);
  if (hit) return hit.label;
  return key.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
