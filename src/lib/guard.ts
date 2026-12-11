/**
 * Spam guard for the lead forms and the assistant. SERVER ONLY.
 *
 * Why it exists: with LEAD_WEBHOOK set, every lead goes to GoHighLevel, and
 * GoHighLevel texts the number on it within seconds. A bot filling the form
 * with other people's numbers would make Chris's business text strangers who
 * never asked. So a lead only goes to the CRM when it looks like a person sent
 * it from this site. Anything doubtful is still KEPT (database, sheet, inbox),
 * because losing a real lead is the one failure this site cannot undo; it is
 * just held back from the CRM, with the reason in its notes, for a person to
 * look at.
 *
 * The checks, cheapest first:
 *   - a hidden field people never see (bots fill every box)
 *   - the form was open for at least 2.5 seconds (bots submit instantly)
 *   - it came from this site (Origin / Referer matches the host)
 *   - no more than LEADS_PER_WINDOW leads from one address in 10 minutes
 *
 * The counters live in memory, so they hold per server instance, not across
 * all of Vercel. That stops a simple script, not a determined attacker; a
 * CAPTCHA (Cloudflare Turnstile) is the next step if spam gets through.
 */

export const HONEYPOT_FIELD = "mp_hp";
export const STARTED_FIELD = "startedAt";
const MIN_FILL_MS = 2500;
const MAX_FILL_MS = 24 * 3600_000;
const WINDOW_MS = 10 * 60_000;
export const LEADS_PER_WINDOW = 5;
/** Past this, the address is refused outright (nothing saved): a flood, not a person. */
export const LEADS_HARD_LIMIT = 20;

const buckets = new Map<string, number[]>();

/** Count one hit for key and return how many it has in the window, this one included. */
export function hit(key: string, windowMs: number, now = Date.now()): number {
  const since = now - windowMs;
  const list = (buckets.get(key) ?? []).filter((t) => t > since);
  list.push(now);
  buckets.set(key, list);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (!v.some((t) => t > since)) buckets.delete(k);
  }
  return list.length;
}

/** For tests. */
export function resetCounters() {
  buckets.clear();
}

export function clientIp(h: Headers): string {
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

/** The request came from a page on this host. Browsers send Origin on every POST fetch. */
export function fromThisSite(h: Headers): boolean {
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").toLowerCase();
  const from = h.get("origin") ?? h.get("referer") ?? "";
  if (!host || !from) return false;
  try {
    return new URL(from).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

export type Verdict =
  | { verdict: "ok" }
  | { verdict: "hold"; reason: string }
  | { verdict: "refuse"; reason: string };

/** Decide what to do with one form lead. Counts it against the sender's address. */
export function checkLead(body: Record<string, unknown>, h: Headers, now = Date.now()): Verdict {
  const n = hit(`lead:${clientIp(h)}`, WINDOW_MS, now);
  if (n > LEADS_HARD_LIMIT) return { verdict: "refuse", reason: "too many leads from one address" };
  if (String(body[HONEYPOT_FIELD] ?? "").trim()) return { verdict: "hold", reason: "the hidden field was filled in" };
  if (!fromThisSite(h)) return { verdict: "hold", reason: "it did not come from a page on this site" };
  const started = Number(body[STARTED_FIELD]);
  const took = now - started;
  if (!Number.isFinite(started) || started <= 0 || took > MAX_FILL_MS) return { verdict: "hold", reason: "no form timing" };
  if (took < MIN_FILL_MS) return { verdict: "hold", reason: `sent ${Math.max(0, Math.round(took / 100) / 10)}s after the form opened` };
  if (n > LEADS_PER_WINDOW) return { verdict: "hold", reason: `${n} leads from one address in 10 minutes` };
  return { verdict: "ok" };
}

/** For a lead with no form (the assistant): only the per-address count applies. True = may go to the CRM. */
export function leadPaceOk(h: Headers, now = Date.now()): boolean {
  return hit(`lead:${clientIp(h)}`, WINDOW_MS, now) <= LEADS_PER_WINDOW;
}

/** The guard's own fields never travel on with the lead. */
export function withoutGuardFields<T extends Record<string, unknown>>(body: T): T {
  const copy = { ...body };
  delete copy[HONEYPOT_FIELD];
  delete copy[STARTED_FIELD];
  return copy;
}

/** Assistant limits per address: a person chatting never meets them; a script burning API spend does. */
export const CHAT_PER_10_MIN = 30;
export const CHAT_PER_DAY = 150;
export function chatAllowed(h: Headers, now = Date.now()): boolean {
  const ip = clientIp(h);
  const short = hit(`chat10:${ip}`, WINDOW_MS, now);
  const day = hit(`chatday:${ip}`, 24 * 3600_000, now);
  return short <= CHAT_PER_10_MIN && day <= CHAT_PER_DAY;
}
