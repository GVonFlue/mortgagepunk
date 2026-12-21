/**
 * Lead delivery.
 *
 * Every lead on this site — the forms, the call request, the assistant —
 * lands here, and this is the only place that knows where leads go. Before
 * this, the fan-out was written twice (once in /api/lead, once inline in the
 * chat route) and the two had already drifted: the chat copy sent a different
 * shape and skipped a field. One function, one shape, one place to add the
 * next destination.
 *
 * TWO DESTINATIONS, BOTH OPTIONAL, NEITHER ABLE TO BLOCK THE OTHER.
 *
 *   LEAD_ENDPOINT   The Apps Script /exec URL. Writes the backup sheet and
 *                   sends the inbox copy. This is the one that must not break,
 *                   because it is the record of last resort.
 *   LEAD_WEBHOOK    The CRM leg. Chris's CRM is Jungo, which is built on
 *                   Salesforce; its API access was still pending when this was
 *                   written, so this is deliberately a plain webhook rather
 *                   than a Jungo client. Point it at a Zapier or Make catch
 *                   hook that maps into Jungo and the connection is a URL
 *                   paste, not a deploy — and it keeps working unchanged if he
 *                   ever moves off Jungo, which a hand-written Salesforce
 *                   integration would not.
 *
 * They are delivered in parallel and settled independently. A CRM outage must
 * never cost the sheet copy, and vice versa — losing a lead is the one failure
 * this site cannot recover from, so every leg fails loudly into the log and
 * quietly to the visitor.
 */

export type LeadPayload = {
  first: string;
  last?: string;
  email: string;
  phone: string;
  intent?: string;
  notes?: string;
  source: string;
  [k: string]: unknown;
};

export type Delivery = {
  /** True if at least one destination accepted it. */
  ok: boolean;
  /** Which legs were configured and how each went, for the log. */
  results: { name: string; ok: boolean; detail?: string }[];
};

async function post(name: string, url: string, payload: LeadPayload, contentType: string) {
  try {
    const r = await fetch(url, {
      method: "POST",
      /* text/plain for the sheet is not a mistake: Apps Script web apps reject
         a JSON content-type; the body is still JSON and is parsed as such at
         the other end. The CRM leg says application/json, because
         GoHighLevel's Inbound Webhook trigger (the CRM since Dec 2026) only
         reads the fields out of a body it knows is JSON. */
      headers: { "Content-Type": contentType },
      body: JSON.stringify(payload),
    });
    if (!r.ok) throw new Error(`${r.status}`);
    /* Apps Script answers 200 even when the script itself failed, with
       {"ok":false} in the body, so a 200 alone doesn't prove it landed. */
    const text = await r.text().catch(() => "");
    try {
      if (JSON.parse(text)?.ok === false) throw new Error(`refused: ${text.slice(0, 160)}`);
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("refused")) throw e;
      // Not JSON: a plain webhook that said 200. That's a yes.
    }
    return { name, ok: true };
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    console.error(`[lead] ${name} delivery failed:`, detail, payload.email);
    return { name, ok: false, detail };
  }
}

function hasContact(p: LeadPayload): boolean {
  return Boolean(String(p.email ?? "").trim() || String(p.phone ?? "").trim());
}

export async function deliverLead(
  payload: LeadPayload,
  opts: { crm?: boolean } = {}
): Promise<Delivery> {
  const stamped: LeadPayload = {
    ...payload,
    receivedAt: payload.receivedAt ?? new Date().toISOString(),
  };

  const legs: Promise<{ name: string; ok: boolean; detail?: string }>[] = [];
  if (process.env.LEAD_ENDPOINT) {
    legs.push(post("sheet", process.env.LEAD_ENDPOINT, stamped, "text/plain;charset=utf-8"));
  }
  /* A lead with no email and no phone (an old-style Calendly pointer) gives
     the CRM nothing it could make a contact from, so it is not sent there.
     /api/lead also passes crm: false for the "booked" pointer that follows a
     Calendly booking, whose person already reached the CRM a minute earlier. */
  /* opts.crm === false: the spam guard (lib/guard) held this lead back from
     the CRM, so nothing texts the number until a person has looked. */
  if (process.env.LEAD_WEBHOOK && opts.crm !== false && hasContact(stamped)) {
    legs.push(post("crm", process.env.LEAD_WEBHOOK, stamped, "application/json"));
  }

  if (legs.length === 0) {
    // Loud in the log, because this means the lead exists only in the database.
    console.error(
      "[lead] no destination configured (LEAD_ENDPOINT / LEAD_WEBHOOK). Lead:",
      stamped.email
    );
    return { ok: false, results: [] };
  }

  const results = await Promise.all(legs);
  return { ok: results.some((r) => r.ok), results };
}
