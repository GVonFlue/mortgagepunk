"use client";

/** Opens the browser's print dialog, where "Save as PDF" makes the file. */
export default function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} style={{ cursor: "pointer", padding: "8px 14px" }}>
      Print or save as PDF
    </button>
  );
}
