"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The browser half of lib/guard: when the form appeared, and a box people
 * never see. Spread extra() into the body posted to /api/lead and render
 * field anywhere inside the form.
 */
export function useLeadGuard() {
  const started = useRef(0);
  const [hp, setHp] = useState("");
  useEffect(() => {
    started.current = Date.now();
  }, []);
  const field = (
    <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
      <label>
        Leave this empty
        <input
          type="text"
          name="mp_hp"
          tabIndex={-1}
          autoComplete="off"
          value={hp}
          onChange={(e) => setHp(e.target.value)}
        />
      </label>
    </div>
  );
  return { field, extra: () => ({ startedAt: started.current, mp_hp: hp }) };
}
