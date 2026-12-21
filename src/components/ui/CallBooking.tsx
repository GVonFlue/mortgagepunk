"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import w from "@/components/ui/Modal.module.css";
import { CALENDLY_URL, EXTERNAL } from "@/lib/links";
import { useLeadGuard } from "@/lib/useLeadGuard";
import { useSmsConsent } from "@/lib/useSmsConsent";

/**
 * "Schedule a call with Chris" — his real Calendly, inside our own frame.
 *
 * WHAT THIS REPLACED, TWICE OVER.
 *
 * First the card painted into the Ask artwork linked to /book. That page is
 * the speaking desk: keynotes, podcasts, press, sponsorship. Somebody who had
 * just read "Real conversation. Real answers." about their mortgage landed on
 * a form asking which event they were hosting.
 *
 * Then this component captured a name, a suggested day and a time window, and
 * Chris confirmed by hand. That existed only because there was no live
 * calendar to point at. There is one now, so the visitor picks a real slot and
 * it is booked — no second message, nothing for Chris to chase, and no gap
 * between wanting the call and having it in the diary.
 *
 * WHY AN IFRAME AND NOT CALENDLY'S POPUP SCRIPT. Their widget.js opens
 * Calendly's own overlay, which is a white box with Calendly's chrome on it —
 * the visitor is visibly handed off to somebody else's product halfway through
 * the page. Embedding the scheduler inside our own modal keeps the frame, the
 * heading, the close button and the scrim ours, and gives Calendly only the
 * grid it needs. It is also one fewer third-party script on every page that
 * carries this button.
 *
 * NOTHING LEAVES THE SITE. That is the whole requirement here — no new tab, no
 * redirect. The one exception is the escape hatch at the foot of the panel,
 * which only matters if the embed cannot load at all; see `failed` below.
 *
 * embed_domain MUST BE THE LIVE HOSTNAME. Calendly checks it before it will
 * render in a frame, and it is what lets the booking post back to us — so it
 * is read from the browser rather than hard-coded, which also means it is
 * correct on a preview deployment without anyone remembering to change it.
 *
 * NAME AND EMAIL FIRST (Dec 2026). Calendly's message back to this page
 * carries only the URIs of the event and the invitee, never the name or the
 * email, so a visitor who opened the calendar and left — or booked — was a
 * lead nobody could answer. Now the modal opens on a short step that asks
 * for a first name and an email (phone and the texting box optional), posts
 * that to /api/lead like every other form, and only then shows the calendar,
 * with the name and email already filled in on Calendly's own form. The
 * visitor types them once. That first post is what reaches the CRM and the
 * instant reply.
 *
 * The listener below still catches `calendly.event_scheduled` and posts a
 * short `booked: true` record with the same email, so Backstage and the Suite
 * see that the call was actually booked. /api/lead keeps that one out of the
 * CRM, so nobody gets the instant reply twice.
 *
 * Rendered through a portal into <body>: the Ask section is a stacking
 * context, and a fixed overlay inside one is trapped by it. Same reason the
 * chat panel portals out on phones.
 */

/** Calendly's own origin, so a message from anywhere else is ignored. */
const CALENDLY_ORIGIN = "https://calendly.com";

type Phase = "details" | "booking" | "booked";

/** The same shape check /api/lead makes, so the visitor hears about a typo before the round trip. */
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function CallBooking({
  className = "",
  children,
  label,
  url = CALENDLY_URL,
  kicker = "Talk it through",
  title = "Schedule a call",
  accent = "with Chris.",
  lede = "No pitch and no credit pull. Pick a time that suits you and he’ll call.",
  source = "calendly-booking",
}: {
  className?: string;
  /** The trigger's contents. Use this for a hotspot with no text of its own. */
  children?: React.ReactNode;
  /** Convenience for an ordinary labelled button. */
  label?: string;
  /**
   * Which Calendly event to open. Defaults to the phone call; the footer's
   * free consultation passes the pre-approval event instead.
   *
   * ONE COMPONENT RATHER THAN TWO. Everything that makes this worth having —
   * the branded frame, the readiness detection that does not trust the
   * iframe's load event, the escape hatch, the post back to /api/lead — is
   * identical whichever event is being booked. Only the URL and the words
   * above it change, so those are props and the machinery is not duplicated.
   */
  url?: string;
  kicker?: string;
  title?: string;
  /** The second line of the heading, set in red. */
  accent?: string;
  lede?: string;
  /** Tags the lead so the two booking types are tellable apart in Backstage. */
  source?: string;
}) {
  /* NO `mounted` FLAG GUARDING THE PORTAL, which is the usual shape of this.
     The portal is only reached when `open` is true, and `open` can only
     become true from a click — so it cannot run during server rendering and
     there is nothing for the flag to protect against. Dropping it also drops
     a render pass on every mount of every button on the page. */
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("details");
  const [who, setWho] = useState({ first: "", email: "", phone: "" });
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  /* The email the details step saved, so the booked record can be tied to
     the same person. Empty until that step has gone through. */
  const [savedEmail, setSavedEmail] = useState("");
  const guard = useLeadGuard();
  const consent = useSmsConsent({ compact: true });
  const firstField = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [src, setSrc] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  /**
   * The embed URL, built on open rather than at module scope.
   *
   * It depends on window.location, so computing it during render would split
   * the server and the client and produce a hydration mismatch. It is also
   * cheap enough to rebuild each time the modal opens, which keeps it correct
   * if the page was navigated between hostnames.
   */
  const build = useCallback((person: { first: string; email: string; phone: string }) => {
    const q = new URLSearchParams({
      embed_domain: window.location.hostname,
      embed_type: "Inline",
      /* Calendly's cookie notice is its own banner inside our modal, on a site
         that already carries its policy in the footer. */
      hide_gdpr_banner: "1",
      /* The profile photo, the name and the blurb are already the page the
         visitor is standing on. Without this the first thing inside the frame
         is a second, worse introduction to Chris. */
      hide_landing_page_details: "1",
      /* Brand colours. These are a PAID CALENDLY FEATURE — on a free plan they
         are ignored and the grid renders in Calendly's default blue on white,
         which still sits correctly inside the dark frame, just without the
         red. Nothing breaks either way, so they are sent unconditionally. */
      primary_color: "EB2933",
      text_color: "17110E",
      background_color: "FBFBFB",
    });
    /* Pre-fill Calendly's own form with what the visitor just typed, so they
       are not asked twice. `name` and `email` are Calendly's documented
       pre-fill parameters; `location` fills the phone number on an event
       whose location is "I will call the invitee", and is ignored on any
       other kind. */
    if (person.first.trim()) q.set("name", person.first.trim());
    if (person.email.trim()) q.set("email", person.email.trim());
    if (person.phone.trim()) q.set("location", person.phone.trim());
    return `${url}?${q.toString()}`;
  }, [url]);

  /* Opening is the one place all of this state is set, and it belongs in the
     handler rather than in an effect watching `open`. An effect would be a
     second render pass every time the modal appears — and React now flags it,
     correctly, as a cascading render. */
  function show() {
    setSrc("");
    setReady(false);
    setFailed(false);
    setErr("");
    setSending(false);
    /* Somebody who already gave their details on this page visit goes
       straight to the calendar; there is nothing new to ask them. */
    if (savedEmail) {
      setSrc(build(who));
      setPhase("booking");
    } else {
      setPhase("details");
    }
    setOpen(true);
  }

  /* The details step. The lead is posted BEFORE the calendar appears, so a
     visitor who looks at the times and leaves can still be answered.

     A failure that is the visitor's to fix (no name, a mistyped email) stops
     here with a message. Any other failure — our server, their connection —
     does NOT: the calendar opens anyway, because a booking is worth more
     than our copy of the lead, and Calendly still has the name and email
     from the pre-fill. */
  async function toCalendar() {
    const first = who.first.trim();
    const email = who.email.trim();
    if (!first || !email) {
      setErr("Your first name and email are needed, so Chris can reach you.");
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setErr("That email doesn’t look right. Check it and try again.");
      return;
    }
    setErr("");
    setSending(true);
    try {
      const r = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first,
          email,
          phone: who.phone.trim(),
          intent: `Opened Calendly — ${title} ${accent}`.trim(),
          notes: "Gave their name and email, then was shown Chris’s calendar. A booking, if they make one, follows as its own record.",
          source,
          ...guard.extra(),
          ...consent.extra(),
        }),
      });
      if (r.status === 400) {
        setSending(false);
        setErr("Check your name and email and try again.");
        return;
      }
    } catch {
      /* Network trouble: carry on to the calendar, see above. */
    }
    setSavedEmail(email);
    setSending(false);
    setSrc(build({ first, email, phone: who.phone }));
    setReady(false);
    setFailed(false);
    setPhase("booking");
  }

  /* Escape closes it, focus moves into the panel, and the page behind stops
     scrolling — without the lock a phone scrolls the page under the modal the
     moment the embed's own scrolling reaches its end. Focus returns to the
     button that opened it, or a keyboard user is dropped at the top of the
     document. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const prev = document.body.style.overflow;
    /* Captured now, not read in the cleanup. By the time cleanup runs the ref
       may point somewhere else entirely, and the focus would land on whatever
       took its place. */
    const opener = trigger.current;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    if (firstField.current) firstField.current.focus({ preventScroll: true });
    else panel.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      opener?.focus({ preventScroll: true });
    };
  }, [open]);

  /* Calendly talks to the page it is embedded in. The only message that
     matters is the one saying a slot was taken. */
  useEffect(() => {
    if (!open) return;

    function onMessage(e: MessageEvent) {
      // An iframe on any origin can post to this window, so the origin is
      // checked before the payload is read, let alone trusted.
      if (e.origin !== CALENDLY_ORIGIN) return;
      const data = e.data as { event?: string; payload?: unknown };
      if (typeof data?.event !== "string") return;
      if (!data.event.startsWith("calendly.")) return;

      /* ANY message from Calendly is the readiness signal, and the iframe's
         own `load` event is NOT — which is the bug this replaced. An iframe
         fires `load` just as happily for a blocked request or an error page
         as for the real thing, so keying the spinner off it meant that in the
         one case the spinner exists for, it vanished and left a blank white
         rectangle with no explanation and no way out. Calendly only speaks
         once it has actually rendered. */
      setReady(true);

      if (data.event === "calendly.event_scheduled") {
        setPhase("booked");

        /* Fire and forget. The booking is already real in Calendly at this
           point — Chris has the invite and the visitor has the confirmation —
           so a failure here must never surface as an error in front of
           somebody who has just successfully booked a call. It is bookkeeping.

           WHAT GOES IN. Calendly's message carries URIs for the event and
           the invitee and nothing else, so the name and email come from the
           details step. `booked: true` keeps this record out of the CRM in
           /api/lead: the person reached it with the details step already,
           and a second post would send them the instant reply twice. */
        const p = data.payload as
          | { event?: { uri?: string }; invitee?: { uri?: string } }
          | undefined;
        void fetch("/api/lead", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            booked: true,
            first: who.first.trim(),
            email: savedEmail,
            intent: `Booked via Calendly — ${title} ${accent}`.trim(),
            notes: [
              "Booked a time through the Calendly embed on the site.",
              "The phone number and any answers are on the Calendly invite.",
              p?.event?.uri && `Event: ${p.event.uri}`,
              p?.invitee?.uri && `Invitee: ${p.invitee.uri}`,
            ]
              .filter(Boolean)
              .join("\n"),
            source,
            ...guard.extra(),
          }),
        }).catch(() => {});
      }
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
    // title and accent are in here because the lead's intent line is built
    // from them, so a footer booking is tellable apart from a hero one.
    // guard is left out on purpose: it is a fresh object every render, and
    // its extra() only reads a ref and the hidden field's value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, source, title, accent, who.first, savedEmail]);

  /* The escape hatch appears on a timer rather than on an event, because the
     failure mode here is silence: a privacy extension or a locked-down
     corporate browser blocks the frame and nothing fires at all. Seven
     seconds is long enough that a slow connection does not get told the site
     is broken, and short enough that nobody is left staring at a spinner. */
  useEffect(() => {
    if (!open || ready || phase !== "booking") return;
    const t = setTimeout(() => setFailed(true), 7000);
    return () => clearTimeout(t);
  }, [open, ready, phase]);

  const modal = (
    <div
      className={w.scrim}
      onClick={(e) => e.target === e.currentTarget && setOpen(false)}
    >
      <div
        ref={panel}
        tabIndex={-1}
        /* The tall booking frame only once the calendar is showing. The
           details step is a short form and sits in the ordinary panel. */
        className={phase === "details" ? w.panel : `${w.panel} ${w.bookPanel}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cb-title"
      >
        <button
          type="button"
          className={w.close}
          onClick={() => setOpen(false)}
          aria-label="Close"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>

        {phase === "booked" ? (
          <div className={w.done}>
            <span className={w.kick}>Locked in</span>
            <h2 id="cb-title" className={w.title}>
              You&rsquo;re on
              <em>his calendar.</em>
            </h2>
            <p className={w.lede}>
              The invite is in your inbox with the number to call. Bring
              whatever you&rsquo;ve got — a rate someone quoted you, a
              pre-approval that fell over, or nothing at all.
            </p>
            <button
              type="button"
              className={w.submit}
              onClick={() => setOpen(false)}
            >
              Back to the site <span aria-hidden="true">&rarr;</span>
            </button>
          </div>
        ) : phase === "details" ? (
          /* A real form, so Enter submits it and the browser offers its
             autofill. Same frame and words as the calendar step, so it reads
             as the first half of one thing rather than a detour. */
          <form
            className={w.details}
            onSubmit={(e) => {
              e.preventDefault();
              void toCalendar();
            }}
            noValidate
          >
            <span className={w.kick}>{kicker}</span>
            <h2 id="cb-title" className={w.title}>
              {title}
              <em>{accent}</em>
            </h2>
            <p className={w.lede}>
              First, who&rsquo;s booking? Then pick a time on Chris&rsquo;s
              calendar. If the time doesn&rsquo;t work out, this is how he
              gets back to you.
            </p>

            <div className={w.grid}>
              <label className={w.field}>
                <span>First name</span>
                <input
                  ref={firstField}
                  value={who.first}
                  onChange={(e) => setWho({ ...who, first: e.target.value })}
                  autoComplete="given-name"
                  required
                />
              </label>
              <label className={w.field}>
                <span>Email</span>
                <input
                  type="email"
                  value={who.email}
                  onChange={(e) => setWho({ ...who, email: e.target.value })}
                  autoComplete="email"
                  inputMode="email"
                  required
                />
              </label>
              <label className={`${w.field} ${w.wide}`}>
                <span>Mobile (optional)</span>
                <input
                  type="tel"
                  value={who.phone}
                  onChange={(e) => setWho({ ...who, phone: e.target.value })}
                  autoComplete="tel"
                />
              </label>
            </div>

            <div className={w.consent}>{consent.field}</div>
            {guard.field}

            <button type="submit" className={w.submit} disabled={sending}>
              {sending ? "One second…" : "Pick a time"}{" "}
              <span aria-hidden="true">&rarr;</span>
            </button>
            {err && (
              <p className={w.err} role="alert">
                {err}
              </p>
            )}
            <p className={w.disc}>
              No credit pull. We don&rsquo;t sell your information. Chris
              Waipa &middot; NMLS #339232. This is a conversation, not an
              application.
            </p>
          </form>
        ) : (
          <>
            <div className={w.bookHead}>
              <span className={w.kick}>{kicker}</span>
              <h2 id="cb-title" className={w.title}>
                {title}
                <em>{accent}</em>
              </h2>
              <p className={w.lede}>{lede}</p>
            </div>

            <div className={w.embedWrap}>
              {!ready && (
                <div className={w.embedLoad} aria-live="polite">
                  <span className={w.spinner} aria-hidden="true" />
                  <p>Loading Chris&rsquo;s calendar…</p>
                  {failed && (
                    <p className={w.fallback}>
                      Still nothing? Some browsers block embedded calendars.{" "}
                      <a href={url} {...EXTERNAL}>
                        Open it in a new tab instead
                      </a>
                      .
                    </p>
                  )}
                </div>
              )}
              {src && (
                <iframe
                  className={w.embed}
                  src={src}
                  title="Schedule a call with Chris Waipa"
                  /* The scheduler needs its own storage for the timezone and
                     the in-progress booking, and its own scripts and forms to
                     run at all. It gets nothing beyond that — no top-level
                     navigation, so it cannot move the page out from under the
                     visitor, which is the one thing this must never do. */
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                />
              )}
            </div>

            <p className={w.disc}>
              Scheduling runs on Calendly. Chris Waipa &middot; NMLS #339232.
              This is a conversation, not an application.
            </p>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={className}
        onClick={show}
        aria-label={children && !label ? "Schedule a call with Chris" : undefined}
      >
        {children ?? (
          <>
            {label ?? "Schedule a call"} <span aria-hidden="true">&rarr;</span>
          </>
        )}
      </button>
      {open && createPortal(modal, document.body)}
    </>
  );
}
