"use client";

import { useState } from "react";
import { SMS_CONSENT_TEXT } from "./consent";

/**
 * The "OK to text me" box (lib/consent). Never ticked to start with. Render
 * field inside the form and spread extra() into the body posted to /api/lead.
 */
export function useSmsConsent(opts: { compact?: boolean } = {}) {
  const [ok, setOk] = useState(false);
  const field = (
    <label
      style={{
        display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer",
        fontSize: opts.compact ? 12 : 13, lineHeight: 1.5, color: "#B5B5B5", textAlign: "left",
        textTransform: "none", letterSpacing: "normal", fontWeight: 400,
      }}
    >
      <input
        type="checkbox"
        name="sms_consent"
        checked={ok}
        onChange={(e) => setOk(e.target.checked)}
        style={{ marginTop: 3, flex: "none", width: "auto" }}
      />
      <span>{SMS_CONSENT_TEXT}</span>
    </label>
  );
  return { field, extra: () => ({ sms_consent: ok }) };
}
