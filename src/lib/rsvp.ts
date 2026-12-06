/**
 * Event RSVPs: the vocabulary the sign-up form, the API route and the Suite
 * all have to agree on.
 *
 * WHY THIS IS NOT IN THE FORM COMPONENT. That file is "use client", and a
 * server module importing a value from a client module gets a reference, not
 * the value (see lib/event.ts for the day that bit). The route validates
 * against these same lists, so they live where both sides can read them.
 *
 * The keys are stored as typed in the database (event_registrations
 * .attendee_role and .interest) and the Suite labels them from its own copy
 * (mortgagepunk-suite, src/lib/mp.ts ATTENDEE_ROLES). Renaming a key here
 * without renaming it there gives the Suite a row it shows as raw text.
 */

export const ATTENDEE_ROLES = {
  realtor: "Realtor",
  buyer: "Home buyer",
  homeowner: "Homeowner",
  investor: "Investor",
  partner: "Business partner",
  other: "Something else",
} as const;
export type AttendeeRole = keyof typeof ATTENDEE_ROLES;

/** "none" is a real answer: most people come for the night, not a mortgage. */
export const INTERESTS = {
  none: "Just here for the event",
  buy: "Buying a home",
  refinance: "Refinancing",
  invest: "Investing in real estate",
} as const;
export type Interest = keyof typeof INTERESTS;

/**
 * The exact words beside the texting box. Stored with the RSVP, with the time
 * it was ticked, so there is a record of what the person agreed to and not
 * just that they agreed. Changing this sentence does not rewrite the consent
 * of anyone who ticked the old one.
 *
 * The box starts unticked and is not required: a seat never depends on it.
 */
export const TEXT_CONSENT =
  "Text me reminders for this event and future Mortgage Punk event dates. Message and data rates may apply. Message frequency varies. Reply STOP to opt out.";

/** What site_events() returns for one open event. */
export type OpenEvent = {
  id: string;
  slug: string | null;
  kind: string;
  name: string;
  city: string | null;
  venue: string | null;
  starts_on: string;
  start_time: string | null;
  blurb: string | null;
  seat_cap: number | null;
  seats_taken: number;
};

/** Seats left, or null when the event has no limit. Never below zero: the
 *  page says "waitlist", not "-3 seats". */
export function seatsLeft(e: Pick<OpenEvent, "seat_cap" | "seats_taken">): number | null {
  return e.seat_cap == null ? null : Math.max(0, e.seat_cap - e.seats_taken);
}

/** "Thursday, January 21, 2027". Built from the date parts, never from
 *  new Date("2027-01-21"), which is midnight UTC and reads as the 20th in
 *  every US time zone. */
export function eventDay(startsOn: string): string {
  const [y, m, d] = startsOn.split("-").map(Number);
  if (!y || !m || !d) return startsOn;
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
  });
}
