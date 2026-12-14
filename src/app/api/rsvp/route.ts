import { NextResponse } from "next/server";
import { getOpenEvents, saveRsvp } from "@/lib/db";
import { deliverLead } from "@/lib/leads";
import { ATTENDEE_ROLES, INTERESTS, TEXT_CONSENT } from "@/lib/rsvp";

/**
 * One RSVP from an event page.
 *
 * THE BROWSER SENDS A SLUG, NOT AN ID. The event is looked up here from the
 * list of open events, so a request cannot name an event that is not taking
 * RSVPs, and the database id never has to be in the page.
 *
 * THE CONSENT WORDS ARE WRITTEN HERE, NOT BY THE BROWSER. The form sends a
 * yes or no; the sentence stored beside the RSVP is the one in lib/rsvp. A
 * request cannot store words nobody was shown.
 *
 * NOTHING IS SENT TO THE VISITOR. No confirmation text and no email go out
 * from here: the confirmation is the page. Messages to people go out from the
 * Suite after a person approves them.
 *
 * IF THE DATABASE IS DOWN the RSVP still goes to the backup sheet and inbox
 * through the same leg every lead uses, and the visitor is told we have their
 * details and will confirm, not that they have a seat. A seat is only ever
 * promised when the database said so.
 */
const s = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "bad json" }, { status: 400 });
  }

  /* A field no person can see. Anything that fills it in is not a person;
     answer as if it worked so it has nothing to learn from. */
  if (s(body.website, 200)) return NextResponse.json({ ok: true, status: "going" });

  const first = s(body.first, 80);
  const last = s(body.last, 80);
  const email = s(body.email, 160);
  const phone = s(body.phone, 40);
  if (!first || !email || !phone) {
    return NextResponse.json({ ok: false, error: "missing required" }, { status: 400 });
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: "bad email" }, { status: 400 });
  }

  const role = s(body.role, 20);
  const interest = s(body.interest, 20);
  const guests = Math.min(10, Math.max(0, Math.trunc(Number(body.guests) || 0)));
  const slug = s(body.event, 60);

  const events = await getOpenEvents();
  const event = events.find((e) => e.slug === slug);

  const input = {
    event: event?.id ?? "",
    first, last, email, phone,
    company: s(body.company, 120),
    role: role in ATTENDEE_ROLES ? role : "",
    guests,
    interest: interest in INTERESTS ? interest : "",
    howHeard: s(body.howHeard, 120),
    consentText: body.textOk === true ? TEXT_CONSENT : "",
  };

  const result = event ? await saveRsvp(input) : null;
  if (result?.ok) {
    return NextResponse.json({ ok: true, status: result.status, already: result.already, guests: result.guests });
  }
  if (result && (result.reason === "closed" || result.reason === "not_found")) {
    return NextResponse.json({ ok: false, error: "closed" }, { status: 409 });
  }
  if (result && result.reason === "missing") {
    return NextResponse.json({ ok: false, error: "missing required" }, { status: 400 });
  }

  /* Either the event list could not be read or the save failed. Keep the
     person: the sheet and inbox get everything they typed. */
  const kept = await deliverLead({
    first, last, email, phone,
    intent: `Event RSVP: ${event?.name ?? slug}`,
    notes: [
      `Event: ${event?.name ?? slug}`,
      input.company && `Company: ${input.company}`,
      input.role && `They are a: ${ATTENDEE_ROLES[input.role as keyof typeof ATTENDEE_ROLES]}`,
      guests > 0 && `Guests: ${guests}`,
      input.interest && `Interested in: ${INTERESTS[input.interest as keyof typeof INTERESTS]}`,
      input.howHeard && `Heard about it from: ${input.howHeard}`,
      `Texts: ${input.consentText ? "yes" : "no"}`,
      "NOT SAVED TO THE SUITE. Add this person to the event by hand.",
    ].filter(Boolean).join("\n"),
    source: "event-rsvp",
  });
  if (kept.ok) return NextResponse.json({ ok: true, status: "pending" });
  return NextResponse.json({ ok: false, error: "not saved" }, { status: 502 });
}
