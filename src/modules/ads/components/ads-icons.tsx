const icon = (d: string) => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

/** The pictures on the four top tiles, the same on sample and real data. */
export const ADS_ICON = {
  spend: icon("M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v8M9.5 10.5h4a1.5 1.5 0 0 1 0 3h-3"),
  roas: icon("M4 17l6-6 4 4 6-8M15 7h5v5"),
  conversions: icon("M4 5h2l2 10h9l2-7H7M9 19.5h.01M16 19.5h.01"),
  cost: icon("M4 12V5h7l9 9-7 7zM8 9h.01"),
};
