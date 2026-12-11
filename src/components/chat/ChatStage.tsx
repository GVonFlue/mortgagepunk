"use client";

// Client component: conversation state, the request, and lead capture.

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import s from "./Chat.module.css";
import { useLeadGuard } from "@/lib/useLeadGuard";
import { useSmsConsent } from "@/lib/useSmsConsent";

/**
 * The assistant, as a full stage rather than a corner bubble.
 *
 * Modelled on the Ask Chris demo in the GetProyTech repo: Chris large and
 * grayscale at the right, the conversation running down the left, and a
 * standing compliance note. That demo was a static mockup; this is the same
 * shape wired to a live model.
 *
 * One component, two shells. `variant="overlay"` is what the floating button
 * opens; `variant="inline"` is the homepage section. Splitting them would mean
 * two copies of the conversation logic and two places for a bug to live.
 *
 * LEAD CAPTURE is explicit, not scraped. After a few exchanges a card appears
 * offering a follow-up. Harvesting an email out of free text works sometimes
 * and misses often — asking plainly converts better and is honest about what
 * happens next.
 */

type Msg = { role: "user" | "assistant"; content: string };

/** Survives reloads, unlike sessionStorage — a dismissal should stick. */
const DISMISS_KEY = "mp_chat_capture_dismissed";

/**
 * The three things somebody arrives wanting.
 *
 * Named intents rather than sample questions. A question list asks the visitor
 * to think of something; three intents ask them to recognise themselves, which
 * is a far lower bar and routes the conversation somewhere useful from the
 * first tap. `send` carries a fuller sentence than the label so the assistant
 * gets real context rather than three words.
 */
const INTENTS = [
  {
    label: "Buy a New Home",
    hint: "First place or next one",
    send: "I want to buy a home. Walk me through what happens first and what I need to have ready.",
  },
  {
    label: "Refinance my Home",
    hint: "Lower the payment or the term",
    send: "I already own and I'm thinking about refinancing. How do I work out whether it makes sense for me?",
  },
  {
    label: "Access my Equity",
    hint: "Put what you've built to work",
    send: "I want to access the equity in my home. What are my options and what would I need to qualify?",
  },
];

/** Deliberately short. The buttons do the explaining. */
const GREETING = "What are you trying to do?";

export default function ChatStage({
  variant = "inline",
  onClose,
  seed,
}: {
  variant?: "inline" | "overlay";
  onClose?: () => void;
  /**
   * A question typed somewhere else — the box on the Ask section — which is
   * sent as soon as this opens. Without it the visitor types their question,
   * the conversation opens, and they have to type it again.
   */
  seed?: string;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", content: GREETING }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [showCapture, setShowCapture] = useState(false);
  /** Once dismissed, never shown again — see DISMISS_KEY below. */
  const [dismissed, setDismissed] = useState(true);
  const [captured, setCaptured] = useState(false);
  const [lead, setLead] = useState({ first: "", email: "", phone: "" });
  const [leadErr, setLeadErr] = useState("");
  const guard = useLeadGuard();
  const consent = useSmsConsent({ compact: true });
  const listRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  const exchanges = msgs.filter((m) => m.role === "user").length;

  /**
   * Keep the conversation pinned to the newest message.
   *
   * Deliberately NOT scrollIntoView: that walks up the tree and scrolls every
   * scrollable ancestor, including the window. Since this component is
   * embedded mid-homepage, calling it on mount dragged the whole page down to
   * the chat — which looked exactly like a broken scroll position on reload.
   *
   * Setting scrollTop on the list itself cannot affect the page. The first
   * render is skipped so nothing moves at all until there's a real message.
   */
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, showCapture]);

  /**
   * Whether the follow-up card has been waved away before.
   *
   * Read once on mount rather than inline, because localStorage throws in
   * some private modes and we would rather show the card than crash.
   */
  useEffect(() => {
    try {
      setDismissed(Boolean(localStorage.getItem(DISMISS_KEY)));
    } catch {
      setDismissed(false);
    }
  }, []);

  // Fire the seeded question once, on open. sentSeed guards against the
  // double-invoke that React does in development and against a re-render
  // sending the same sentence twice.
  const sentSeed = useRef(false);
  useEffect(() => {
    if (seed && !sentSeed.current) {
      sentSeed.current = true;
      void send(seed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);

  // Offer the follow-up once there's a real conversation, and only ever once.
  // Asking again after someone has said no is how a helpful prompt turns into
  // a nag.
  useEffect(() => {
    if (exchanges >= 2 && !captured && !dismissed) setShowCapture(true);
  }, [exchanges, captured, dismissed]);

  function dismissCapture() {
    setShowCapture(false);
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* private mode — it stays dismissed for this session either way */
    }
  }

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: clean }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(1) }),
      });
      const j = await r.json();
      setMsgs([
        ...next,
        { role: "assistant", content: j.reply || "I didn't catch that. Try another way?" },
      ]);
    } catch {
      setMsgs([
        ...next,
        {
          role: "assistant",
          content:
            "Something went wrong on my end. The team is reachable through the form on this page and they answer fast.",
        },
      ]);
    }
    setBusy(false);
  }

  async function submitLead() {
    if (!lead.first.trim() || !lead.email.trim() || !lead.phone.trim()) {
      return setLeadErr("Name, email and mobile — then we'll stop asking.");
    }
    setLeadErr("");
    setBusy(true);
    try {
      const transcript = msgs
        .slice(1)
        .map((m) => `${m.role === "user" ? "Them" : "Assistant"}: ${m.content}`)
        .join("\n\n");
      const r = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...lead,
          last: "",
          intent: "Asked the assistant",
          notes: transcript,
          source: "chat",
          ...guard.extra(),
          ...consent.extra(),
        }),
      });
      if (!r.ok) throw new Error();
      setCaptured(true);
      setShowCapture(false);
      setMsgs((m) => [
        ...m,
        {
          role: "assistant",
          content: `Got it, ${lead.first.trim()}. Someone from the team will reach out — a real person, not a drip campaign. Keep asking in the meantime.`,
        },
      ]);
    } catch {
      setLeadErr("That didn't send. Try again, or use the form on this page.");
    }
    setBusy(false);
  }

  return (
    <div className={`${s.stage} ${variant === "overlay" ? s.stageOverlay : ""}`}>
      {/* Chris, big and grayscale at the right — straight from the demo */}
      <div className={s.stagePhoto} aria-hidden="true">
        <Image
          src="/brand/chris-chat.jpg"
          alt=""
          width={760}
          height={1628}
          sizes="(max-width: 900px) 0px, 40vw"
        />
      </div>

      <div className={s.stageInner}>
        <div className={s.stageTop}>
          <div>
            <span className={s.stageLabel}>Ask Mortgage Punk</span>
            <span className={s.stageStatus}>
              <i />
              AI assistant &middot; not a loan officer
            </span>
          </div>
          {onClose && (
            <button type="button" className={s.stageClose} onClick={onClose} aria-label="Close">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
        </div>

        {/* Everything the visitor actually talks to lives inside one outlined
            box — the message list and the input row together. The panel border
            says "this area of the page is the assistant"; this inner edge says
            "this is the part you type into", which is the distinction a first
            time visitor was not making. */}
        <div className={s.convo}>
          <div className={s.msgs} ref={listRef}>
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? s.msgMe : s.msgBot}>
                {m.content.split("\n").filter(Boolean).map((p, j) => (
                  <p key={j}>{p}</p>
                ))}
              </div>
            ))}

            {/* The three intent buttons that used to sit here — Buy a New
                Home, Refinance, Access my Equity — were removed with the
                redesign. They gave a visitor something to press instead of a
                question to invent, so if engagement drops this is the first
                thing to put back. INTENTS above is kept for that. */}

            {busy && (
              <div className={s.msgBot}>
                <span className={s.dots}>
                  <i /><i /><i />
                </span>
              </div>
            )}

            {showCapture && (
              <div className={s.capture}>
                <button
                  type="button"
                  className={s.captureClose}
                  onClick={dismissCapture}
                  aria-label="Dismiss, and don't ask again"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
                <strong>Want a person to pick this up?</strong>
                <p>
                  Leave these and someone from the team follows up. No obligation,
                  and you can keep asking either way.
                </p>
                <div className={s.captureRow}>
                  <input
                    placeholder="First name"
                    value={lead.first}
                    onChange={(e) => setLead({ ...lead, first: e.target.value })}
                    aria-label="First name"
                  />
                  <input
                    placeholder="Email"
                    type="email"
                    value={lead.email}
                    onChange={(e) => setLead({ ...lead, email: e.target.value })}
                    aria-label="Email"
                  />
                  <input
                    placeholder="Mobile"
                    type="tel"
                    value={lead.phone}
                    onChange={(e) => setLead({ ...lead, phone: e.target.value })}
                    aria-label="Mobile"
                  />
                </div>
{consent.field}
{guard.field}
                {leadErr && <p className={s.captureErr}>{leadErr}</p>}
                <div className={s.captureBtns}>
                  <button type="button" className={s.captureGo} onClick={submitLead} disabled={busy}>
                    Have someone reach out
                  </button>
                  <button type="button" className={s.captureSkip} onClick={dismissCapture}>
                    Not yet
                  </button>
                </div>
              </div>
            )}

          </div>

          <div className={s.inrow}>
            <input
              value={input}
              placeholder="Ask anything about the process..."
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send(input)}
              aria-label="Your question"
            />
            <button
              type="button"
              onClick={() => send(input)}
              disabled={busy || !input.trim()}
              aria-label="Send"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 12h15M13 6l6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>

        <p className={s.stageNote}>
          General information only. Not a rate quote, a pre-approval, or
          financial advice. Chris Waipa &middot; NMLS #339232.
        </p>
      </div>
    </div>
  );
}
