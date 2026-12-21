"use client";

// Client component: toggle plus live preview of the banner.

import { useState } from "react";
import s from "./Backstage.module.css";
import { Field } from "./Field";
import { LIMITS, type Announcement } from "@/lib/content";
import { normalizeSiteHref, isInternalHref } from "@/lib/siteLink";

export default function AnnouncementEditor({
  initial, configured,
}: {
  initial: Announcement;
  configured: boolean;
}) {
  const [a, setA] = useState<Announcement>(initial);
  const [toast, setToast] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!configured) {
      setToast("Preview only — not saved.");
      return setTimeout(() => setToast(""), 2600);
    }
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/backstage/announcement", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(a),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.error || "");
      setToast("Saved.");
      setTimeout(() => setToast(""), 2600);
    } catch (e) {
      setErr(e instanceof Error && e.message ? e.message : "Couldn't save. Try again.");
    }
    setBusy(false);
  }

  return (
    <>
      <div className={s.card}>
        <div className={s.cardHead}>
          <h2 className={s.cardTitle}>The bar</h2>
          <span className={`${s.pill} ${a.enabled ? s.pillGreen : s.pillMuted}`}>
            {a.enabled ? "Showing on the site" : "Hidden"}
          </span>
        </div>

        <label className={s.pill} style={{ cursor: "pointer", display: "inline-flex", marginBottom: 18 }}>
          <input
            type="checkbox"
            checked={a.enabled}
            onChange={(e) => setA({ ...a, enabled: e.target.checked })}
            style={{ marginRight: 8, accentColor: "#EB2933" }}
          />
          Show the bar on every page
        </label>

        <Field label="What it says" value={a.text}
          onChange={(v) => setA({ ...a, text: v })} max={LIMITS.announcement}
          help="One sentence. It has to read at a glance from the top of the page." />
        <Field label="Where it links" value={a.href}
          onChange={(v) => setA({ ...a, href: v })}
          help={linkHelp(a.href)} />
      </div>

      <div className={s.card}>
        <div className={s.cardHead}>
          <h2 className={s.cardTitle}>Preview</h2>
        </div>
        <div style={{
          background: "#EB2933", color: "#0A0A0A", padding: "12px 18px",
          borderRadius: 8, fontWeight: 800, fontSize: 13.5,
          letterSpacing: ".04em", textAlign: "center",
          opacity: a.enabled ? 1 : 0.34,
        }}>
          {a.text || "Your announcement will show here"} &rarr;
        </div>
        {!a.enabled && (
          <p className={s.help} style={{ marginTop: 10 }}>
            Dimmed because the bar is switched off.
          </p>
        )}
      </div>

      {err && <div className={s.loginErr} style={{ marginBottom: 14 }}>{err}</div>}

      <button type="button" className={`${s.btn} ${s.btnPrimary}`}
        onClick={save} disabled={busy}>
        {busy ? "Saving..." : "Save"}
      </button>

      {toast && <div className={s.toast}>{toast}</div>}
    </>
  );
}

/** Says, in plain words, where the bar will actually send people. */
function linkHelp(raw: string): string {
  const href = normalizeSiteHref(raw);
  if (!href) return "Leave empty for no link. For a page on this site, a path like /movement is best.";
  if (isInternalHref(href)) {
    return href !== raw.trim()
      ? `This is a page on this site, so it will be saved as ${href} and open in the same tab.`
      : "A page on this site. Opens in the same tab.";
  }
  return "Another website. Opens in a new tab.";
}
