import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Turning a Webflow form submission (mortgagepunklive.com) into a lead.
 *
 * mortgagepunklive.com is its own Webflow site. Its forms were going only to
 * Webflow's inbox, so nothing reached the Suite. Webflow can send each
 * submission to a webhook; this is the receiving end. See the route
 * (src/app/api/intake/webflow/route.ts) for how it is switched on.
 *
 * Webflow forms name their fields whatever the designer typed ("Name",
 * "Email Address", "Phone Number", "First-Name"), so fields are matched by
 * what they look like, and every field is kept in the notes word for word.
 */

export type WebflowSubmission = {
  formName: string;
  id: string;
  submittedAt: string;
  data: Record<string, string>;
};

/** The submission inside Webflow's body, or null if it isn't one. */
export function readSubmission(body: unknown): WebflowSubmission | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  // v2 webhooks wrap it: { triggerType: "form_submission", payload: {...} }.
  // Older (v1) form webhooks send the submission itself.
  const p = (b.triggerType === "form_submission" && b.payload && typeof b.payload === "object" ? b.payload : b) as Record<string, unknown>;
  if (!p.data || typeof p.data !== "object" || Array.isArray(p.data)) return null;
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(p.data as Record<string, unknown>)) {
    if (v === null || v === undefined) continue;
    data[String(k).slice(0, 80)] = (typeof v === "string" ? v : JSON.stringify(v)).slice(0, 2000);
  }
  return {
    formName: String(p.name ?? p.formName ?? "Webflow form").slice(0, 120),
    id: String(p.id ?? p._id ?? ""),
    submittedAt: String(p.submittedAt ?? p.d ?? ""),
    data,
  };
}

const norm = (k: string) => k.toLowerCase().replace(/[^a-z]/g, "");

function pick(data: Record<string, string>, test: (k: string) => boolean): string {
  for (const [k, v] of Object.entries(data)) if (test(norm(k)) && v.trim()) return v.trim();
  return "";
}

/** Name, email and phone, found by what the field is called. */
export function contactFrom(data: Record<string, string>) {
  const email = pick(data, (k) => k.includes("email")) ||
    Object.values(data).find((v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()))?.trim() || "";
  const phone = pick(data, (k) => k.includes("phone") || k.includes("mobile") || k === "cell" || k.includes("cellphone"));
  let first = pick(data, (k) => k.startsWith("first") || k === "fname" || k === "firstname");
  let last = pick(data, (k) => k.startsWith("last") || k === "lname" || k === "surname");
  if (!first) {
    const full = pick(data, (k) => k === "name" || k === "fullname" || k === "yourname");
    if (full) {
      const parts = full.split(/\s+/);
      first = parts[0];
      if (!last) last = parts.slice(1).join(" ");
    }
  }
  return { first: first.slice(0, 80), last: last.slice(0, 80), email: email.slice(0, 200), phone: phone.slice(0, 40) };
}

/** Every field, one per line, for the lead's notes. */
export function fieldsAsNotes(s: WebflowSubmission): string {
  const lines = Object.entries(s.data).map(([k, v]) => `${k}: ${v}`);
  return [`[mortgagepunklive.com form "${s.formName}"${s.submittedAt ? `, ${s.submittedAt}` : ""}]`, ...lines].join("\n").slice(0, 6000);
}

/**
 * Webflow's signature for webhooks made through its API:
 * HMAC-SHA256(secret, `${x-webflow-timestamp}:${raw body}`) as hex, in
 * x-webflow-signature. Older than 5 minutes is refused (replay).
 */
export function signatureOk(secret: string, rawBody: string, timestamp: string | null, signature: string | null, now = Date.now()): boolean {
  if (!secret || !timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(now - ts) > 5 * 60_000) return false;
  const want = createHmac("sha256", secret).update(`${timestamp}:${rawBody}`).digest("hex");
  const a = Buffer.from(want);
  const b = Buffer.from(signature.trim().toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Constant-time compare for the URL key. */
export function keyOk(expected: string, given: string | null): boolean {
  if (!expected || !given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}
