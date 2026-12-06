"use client";

// Client component: controlled form state and submit handling.

import { useState } from "react";
import s from "../Site.module.css";
import { ATTENDEE_ROLES, INTERESTS, TEXT_CONSENT, type AttendeeRole, type Interest } from "@/lib/rsvp";

/**
 * The sign-up form on an event page.
 *
 * SHORT ON PURPOSE. Name, mobile and email are the only required answers.
 * Everything else helps Chris know who is in the room, and every extra
 * required question costs sign-ups from people standing in a lobby with a
 * phone in one hand.
 *
 * WHAT THE VISITOR IS TOLD AFTERWARDS COMES FROM THE SERVER, three ways:
 *   going     they have a seat
 *   waitlist  the room is full; they are in line
 *   pending   the database was unreachable; their details went to the team
 *             and nobody has promised a seat
 * These are different promises and must never read the same.
 *
 * The texting box starts unticked. A seat does not depend on it.
 */

type Status = "idle" | "sending" | "missing" | "error" | "closed";
type Done = { status: "going" | "waitlist" | "pending"; guests: number; already: boolean };

export default function RsvpForm({
  slug,
  eventName,
  when,
  where,
  full,
}: {
  slug: string;
  eventName: string;
  when: string;
  where: string;
  full: boolean;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [done, setDone] = useState<Done | null>(null);
  const [f, setF] = useState({
    first: "", last: "", email: "", phone: "", company: "",
    role: "" as AttendeeRole | "",
    guests: "0",
    interest: "none" as Interest,
    howHeard: "",
    textOk: false,
    website: "",
  });

  const set =
    (k: keyof typeof f) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setF({ ...f, [k]: e.target.value });

  async function submit() {
    if (!f.first.trim() || !f.email.trim() || !f.phone.trim()) {
      setStatus("missing");
      return;
    }
    setStatus("sending");
    try {
      const r = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, guests: Number(f.guests), event: slug }),
      });
      const out = await r.json().catch(() => ({}));
      if (r.ok && out.ok) {
        setDone({ status: out.status, guests: out.guests ?? Number(f.guests), already: !!out.already });
        return;
      }
      setStatus(out.error === "closed" ? "closed" : out.error === "missing required" || out.error === "bad email" ? "missing" : "error");
    } catch {
      setStatus("error");
    }
  }

  if (done) {
    const head = done.status === "going" ? "You're in." : done.status === "waitlist" ? "You're on the waitlist." : "We got it.";
    return (
      <div className={s.form} role="status">
        <h3 style={{ fontFamily: "var(--font-display)", fontSize: 34, textTransform: "uppercase", margin: 0 }}>{head}</h3>
        {done.status === "going" && (
          <p className={s.lede} style={{ marginTop: 8 }}>
            {done.already ? "Your RSVP is updated. " : ""}
            {eventName}, {when}
            {where ? `, ${where}` : ""}.
            {done.guests > 0 ? ` We saved ${done.guests} guest ${done.guests === 1 ? "seat" : "seats"} with you.` : ""} Put it on
            your calendar and give your name at the door.
          </p>
        )}
        {done.status === "waitlist" && (
          <p className={s.lede} style={{ marginTop: 8 }}>
            The room is full right now. You are in line for {eventName}, and the team will reach out if a seat opens.
          </p>
        )}
        {done.status === "pending" && (
          <p className={s.lede} style={{ marginTop: 8 }}>
            Your details reached the team. Someone will confirm your seat for {eventName} by phone or email.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={s.form}>
      {full && (
        <p className={s.disc} style={{ color: "#EB2933", fontSize: 14 }}>
          Every seat is taken. Sign up and you are on the waitlist.
        </p>
      )}
      <div className={s.row2}>
        <div className={s.field}>
          <label htmlFor="rs-first">First name</label>
          <input id="rs-first" value={f.first} onChange={set("first")} autoComplete="given-name" />
        </div>
        <div className={s.field}>
          <label htmlFor="rs-last">Last name</label>
          <input id="rs-last" value={f.last} onChange={set("last")} autoComplete="family-name" />
        </div>
      </div>
      <div className={s.row2}>
        <div className={s.field}>
          <label htmlFor="rs-phone">Mobile</label>
          <input id="rs-phone" type="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" />
        </div>
        <div className={s.field}>
          <label htmlFor="rs-email">Email</label>
          <input id="rs-email" type="email" value={f.email} onChange={set("email")} autoComplete="email" />
        </div>
      </div>
      <div className={s.row2}>
        <div className={s.field}>
          <label htmlFor="rs-role">I am a</label>
          <select id="rs-role" value={f.role} onChange={set("role")}>
            <option value="">Pick one</option>
            {(Object.keys(ATTENDEE_ROLES) as AttendeeRole[]).map((k) => (
              <option key={k} value={k}>{ATTENDEE_ROLES[k]}</option>
            ))}
          </select>
        </div>
        <div className={s.field}>
          <label htmlFor="rs-company">Company (optional)</label>
          <input id="rs-company" value={f.company} onChange={set("company")} autoComplete="organization" />
        </div>
      </div>
      <div className={s.row2}>
        <div className={s.field}>
          <label htmlFor="rs-guests">Bringing anyone?</label>
          <select id="rs-guests" value={f.guests} onChange={set("guests")}>
            <option value="0">Just me</option>
            <option value="1">Me plus 1</option>
            <option value="2">Me plus 2</option>
            <option value="3">Me plus 3</option>
            <option value="4">Me plus 4</option>
          </select>
        </div>
        <div className={s.field}>
          <label htmlFor="rs-interest">Anything on your mind?</label>
          <select id="rs-interest" value={f.interest} onChange={set("interest")}>
            {(Object.keys(INTERESTS) as Interest[]).map((k) => (
              <option key={k} value={k}>{INTERESTS[k]}</option>
            ))}
          </select>
        </div>
      </div>
      <div className={s.field}>
        <label htmlFor="rs-heard">Who told you about it? (optional)</label>
        <input id="rs-heard" value={f.howHeard} onChange={set("howHeard")} />
      </div>

      {/* Off screen, out of the tab order, hidden from screen readers. See the route. */}
      <div aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor="rs-website">Website</label>
        <input id="rs-website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} />
      </div>

      <label className={s.disc} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, cursor: "pointer" }}>
        <input
          type="checkbox"
          checked={f.textOk}
          onChange={(e) => setF({ ...f, textOk: e.target.checked })}
          style={{ marginTop: 3, accentColor: "#EB2933" }}
        />
        <span>{TEXT_CONSENT}</span>
      </label>

      <div>
        <button
          type="button"
          onClick={submit}
          disabled={status === "sending"}
          className={`${s.btn} ${s.btnSolid}`}
          style={{ border: 0, cursor: "pointer" }}
        >
          {status === "sending" ? "Saving..." : full ? "Join the waitlist" : "Save my seat"}{" "}
          <span aria-hidden="true">&rarr;</span>
        </button>
      </div>
      {status === "missing" && (
        <p className={s.disc} style={{ color: "#EB2933" }} role="alert">
          First name, mobile and a working email are required.
        </p>
      )}
      {status === "closed" && (
        <p className={s.disc} style={{ color: "#EB2933" }} role="alert">
          Sign-ups for this event just closed.
        </p>
      )}
      {status === "error" && (
        <p className={s.disc} style={{ color: "#EB2933" }} role="alert">
          That didn&rsquo;t go through on our end. Give it a minute and try again.
        </p>
      )}
      <p className={s.disc}>
        We use this to hold your seat and follow up about the event. We do not sell your information.
      </p>
    </div>
  );
}
