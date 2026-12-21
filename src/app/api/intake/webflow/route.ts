import { NextResponse } from "next/server";
import { createLead } from "@/lib/db";
import { deliverLead } from "@/lib/leads";
import { contactFrom, fieldsAsNotes, keyOk, readSubmission, signatureOk } from "@/lib/webflowIntake";

export const runtime = "nodejs";

/**
 * POST /api/intake/webflow — form submissions from mortgagepunklive.com.
 *
 * OFF UNTIL ONE OF THESE IS SET in Vercel (Production), server-side only:
 *   WEBFLOW_INTAKE_KEY      a long random string. The webhook URL is then
 *                           https://mortgagepunk.com/api/intake/webflow?key=<it>
 *                           (for a webhook added in Webflow's Site settings,
 *                           which Webflow does not sign).
 *   WEBFLOW_WEBHOOK_SECRET  the secretKey Webflow returns when a webhook is
 *                           made through its API; requests are then checked
 *                           against x-webflow-signature.
 * With neither set it answers 503 and saves nothing.
 *
 * WHAT A SUBMISSION BECOMES. One row in `leads`, exactly like a form on this
 * site, with source "waitlist": everything on mortgagepunklive.com is about
 * the conference, so these people are conference contacts, never counted as
 * borrower leads (the Suite already maps "waitlist" to attendee). Every field
 * Webflow sent is kept in the notes with the form's name. A Webflow form has
 * no texting consent box, so the lead says no texting.
 *
 * Webflow retries a delivery it thinks failed; the same submission id is
 * only saved once per server instance.
 */
const seen = new Set<string>();

export async function POST(req: Request) {
  const key = process.env.WEBFLOW_INTAKE_KEY ?? "";
  const secret = process.env.WEBFLOW_WEBHOOK_SECRET ?? "";
  if (!key && !secret) {
    return NextResponse.json({ ok: false, error: "not switched on" }, { status: 503 });
  }

  const raw = await req.text();
  const url = new URL(req.url);
  const allowed =
    keyOk(key, url.searchParams.get("key")) ||
    signatureOk(secret, raw, req.headers.get("x-webflow-timestamp"), req.headers.get("x-webflow-signature"));
  if (!allowed) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, error: "bad json" }, { status: 400 });
  }
  const sub = readSubmission(body);
  // Not a form submission (Webflow sends other events too): accept and ignore.
  if (!sub) return NextResponse.json({ ok: true, ignored: true });

  if (sub.id) {
    if (seen.has(sub.id)) return NextResponse.json({ ok: true, duplicate: true });
    seen.add(sub.id);
    if (seen.size > 2000) seen.clear();
  }

  const c = contactFrom(sub.data);
  if (!c.email && !c.phone) {
    console.warn(`[intake/webflow] "${sub.formName}" had no email or phone; not saved`);
    return NextResponse.json({ ok: true, ignored: "no contact" });
  }

  const lead = {
    first: c.first || "Conference contact",
    last: c.last,
    email: c.email,
    phone: c.phone,
    intent: `mortgagepunklive.com: ${sub.formName}`,
    notes: ["[No texting consent: reply by email or call]", fieldsAsNotes(sub)].join("\n"),
    source: "waitlist",
  };
  const saved = await createLead(lead);
  const delivery = await deliverLead({ ...lead, sms_consent: "no", site: "mortgagepunklive.com" });
  if (!saved && !delivery.ok) {
    // Let Webflow retry later.
    if (sub.id) seen.delete(sub.id);
    return NextResponse.json({ ok: false, error: "not saved" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
