/* Round severity mark with a glyph: exclamation for high, flag for medium, dot for low. Always paired with the severity word. */
export function SeverityIcon({ severity }: { severity: "high" | "medium" | "low" }) {
  return (
    <span className="mx-finding-icon" data-severity={severity} aria-hidden="true">
      {severity === "high" ? <svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 4 2.5 20h19L12 4Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M12 10v4.5M12 17.4v.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        : severity === "medium" ? <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 21V4m0 1h11l-2.5 4L17 13H6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></svg>
        : <svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="4" fill="currentColor" /></svg>}
    </span>
  );
}

