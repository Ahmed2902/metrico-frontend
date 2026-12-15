import type { ReactNode } from "react";

/* Small stroke icons for the landing tiles. Decorative: they sit beside a visible label. */
const paths: Record<string, ReactNode> = {
  money: <><path d="M3 7h18v12H3z" /><path d="M3 10h18" /><path d="M7 15h3" /></>,
  stock: <><path d="M3 8l9-5 9 5v8l-9 5-9-5z" /><path d="M3 8l9 5 9-5" /><path d="M12 13v8" /></>,
  ads: <><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>,
  growth: <><path d="M4 16l6-6 4 4 6-7" /><path d="M15 7h5v5" /></>,
  cost: <><circle cx="12" cy="12" r="9" /><path d="M12 7v10" /><path d="M15 9.5c-.8-.9-1.8-1.3-3-1.3-1.7 0-2.8.8-2.8 2s1 1.7 3 2.1 3 .9 3 2.1-1.2 2-3 2c-1.2 0-2.3-.5-3.2-1.4" /></>,
  journey: <><circle cx="6" cy="18" r="2" /><circle cx="18" cy="6" r="2" /><path d="M8 18h6a4 4 0 0 0 0-8h-4a4 4 0 0 1 0-8h6" /></>,
  terminal: <><path d="M4 5h16v14H4z" /><path d="M8 10l3 2-3 2" /><path d="M13 15h3" /></>,
  plug: <><path d="M9 3v5" /><path d="M15 3v5" /><path d="M6 8h12v3a6 6 0 0 1-12 0z" /><path d="M12 17v4" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  layers: <><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 13l9 5 9-5" /></>,
};

export type LandingIconName = keyof typeof paths;

export function LandingIcon({ name, size = 20 }: { name: LandingIconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {paths[name]}
    </svg>
  );
}

/** A rounded tile holding an icon, in one of the status colours. */
export function IconTile({ name, tone = "neutral", size = 56 }: { name: LandingIconName; tone?: "neutral" | "green" | "blue" | "purple" | "amber" | "red"; size?: number }) {
  return <span className="lp-tile" data-tone={tone} style={{ width: size, height: size }}><LandingIcon name={name} size={Math.round(size * 0.42)} /></span>;
}
