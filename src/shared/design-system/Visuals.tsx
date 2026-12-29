import { figure } from "./ValueStates";
import { useId, type ReactNode } from "react";
import { ProductImage, type ProductImageSize } from "./ProductArt";

/* Data-visual building blocks: sparkline, donut, health ring, bar list, stacked bar, channel marks and ad creative
   thumbnails. Colours come from the --mx-chart-* tokens; every visual has a text equivalent next to it. */

export type ChannelKey = "meta" | "tiktok" | "google" | "shopify" | "bosta" | "paymob" | "kashier";
export const CHANNELS: Record<ChannelKey, { label: string; color: string; soft: string; /** File name in /public/brand/providers. */ logo: string }> = {
  meta: { label: "Meta", color: "var(--mx-chart-1)", soft: "var(--mx-info-bg)", logo: "meta" },
  tiktok: { label: "TikTok", color: "var(--mx-chart-4)", soft: "color-mix(in srgb, var(--mx-chart-4) 16%, transparent)", logo: "tiktok" },
  google: { label: "Google Ads", color: "var(--mx-chart-2)", soft: "color-mix(in srgb, var(--mx-chart-2) 16%, transparent)", logo: "google-ads" },
  shopify: { label: "Shopify", color: "var(--mx-chart-3)", soft: "var(--mx-success-bg)", logo: "shopify" },
  bosta: { label: "Bosta", color: "var(--mx-danger)", soft: "var(--mx-danger-bg)", logo: "bosta" },
  paymob: { label: "Paymob", color: "var(--mx-chart-1)", soft: "var(--mx-info-bg)", logo: "paymob" },
  kashier: { label: "Kashier", color: "var(--mx-chart-2)", soft: "color-mix(in srgb, var(--mx-chart-2) 16%, transparent)", logo: "kashier" },
};
const channelOf = (c: string) => CHANNELS[(c in CHANNELS ? c : "shopify") as ChannelKey];

/** Small coloured badge with the platform's logo. Pair it with the platform name in text. */
export function ChannelMark({ channel, size = 22 }: { channel: string; size?: number }) {
  const c = channelOf(channel);
  return <span className="mx-channel-mark" aria-hidden="true" style={{ inlineSize: size, blockSize: size, background: c.soft, color: c.color }}><i style={{ maskImage: `url(/brand/providers/${c.logo}.svg)` }} /></span>;
}

export function ChannelChip({ channel, children }: { channel: string; children?: ReactNode }) {
  const c = channelOf(channel);
  return <span className="mx-channel-chip"><ChannelMark channel={channel} size={20} />{children ?? c.label}</span>;
}

/** Tiny trend line with a soft fill. Decorative: the value it summarises is always printed next to it. */
export function Sparkline({ values, color = "var(--mx-chart-1)", height = 32, fill = true }: { values: number[]; color?: string; height?: number; fill?: boolean }) {
  const id = useId().replace(/:/g, "");
  if (values.length < 2) return null;
  const w = 120;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 3;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, pad + (1 - (v - min) / span) * (height - pad * 2)] as const);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1]!;
  return (
    <svg className="mx-spark" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" width="100%" height={height} aria-hidden="true">
      <defs>
        <linearGradient id={`sg-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill ? <polygon points={`0,${height} ${line} ${w},${height}`} fill={`url(#sg-${id})`} /> : null}
      <polyline points={line} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={last[0]} cy={last[1]} r="2.6" fill={color} stroke="var(--mx-surface)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export type DonutSegment = { label: string; value: number; color: string; display?: string };

/** Donut with the total in the middle and a legend with values and shares beside it. */
export function Donut({ segments, centerValue, centerLabel, size = 164, thickness = 20, ariaLabel }: { segments: DonutSegment[]; centerValue: string; centerLabel: string; size?: number; thickness?: number; ariaLabel: string }) {
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const gap = segments.filter((s) => s.value > 0).length > 1 ? 3 : 0;
  let offset = 0;
  return (
    <div className="mx-donut">
      <div className="mx-donut-plot" style={{ inlineSize: size, blockSize: size }} role="img" aria-label={ariaLabel}>
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--mx-surface-muted)" strokeWidth={thickness} />
          {total > 0 ? segments.map((s) => {
            const len = (Math.max(0, s.value) / total) * c;
            const el = len > 0 ? <circle key={s.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={thickness} strokeDasharray={`${Math.max(0, len - gap)} ${c - Math.max(0, len - gap)}`} strokeDashoffset={-offset} transform={`rotate(-90 ${size / 2} ${size / 2})`} /> : null;
            offset += len;
            return el;
          }) : null}
        </svg>
        <div className="mx-donut-center"><strong>{centerValue}</strong><span>{centerLabel}</span></div>
      </div>
      <ul className="mx-donut-legend">
        {segments.map((s) => (
          <li key={s.label}>
            <span className="mx-swatch" style={{ background: s.color }} aria-hidden="true" />
            <span className="mx-donut-name">{s.label}</span>
            <span className="mx-donut-val">{figure(s.display ?? s.value)}</span>
            <span className="mx-donut-share">{total > 0 && s.display !== "Unknown" ? `${Math.round((s.value / total) * 100)}%` : ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Score ring (0 to 100) with the number inside. */
export function ScoreRing({ value, label, size = 96, tone = "accent" }: { /** Null is Unknown: the ring is empty and says a dash, never 0. */ value: number | null; label: string; size?: number; tone?: "accent" | "success" | "warning" | "danger" }) {
  const thickness = 9;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const v = value === null ? 0 : Math.max(0, Math.min(100, value));
  const color = tone === "success" ? "var(--mx-success)" : tone === "warning" ? "var(--mx-chart-2)" : tone === "danger" ? "var(--mx-danger)" : "var(--mx-accent)";
  return (
    <div className="mx-ring" style={{ inlineSize: size, blockSize: size }} role="img" aria-label={value === null ? `${label}: unknown` : `${label}: ${Math.round(v)} out of 100`}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--mx-surface-muted)" strokeWidth={thickness} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={thickness} strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div className="mx-ring-center"><strong>{value === null ? "—" : Math.round(v)}</strong><span>{label}</span></div>
    </div>
  );
}

export type BarItem = { key: string; label: ReactNode; value: number; display: ReactNode; color?: string; sub?: ReactNode; leading?: ReactNode };

/** Horizontal bars with the label, value and an optional picture or mark in front. Bars share one scale. */
export function BarList({ items, max, ariaLabel }: { items: BarItem[]; max?: number; ariaLabel: string }) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="mx-barlist" aria-label={ariaLabel}>
      {items.map((i) => (
        <li key={i.key}>
          {i.leading ? <span className="mx-barlist-lead">{i.leading}</span> : null}
          <span className="mx-barlist-body">
            <span className="mx-barlist-row"><span className="mx-barlist-label">{i.label}</span><span className="mx-barlist-value">{figure(i.display)}</span></span>
            <span className="mx-barlist-track" aria-hidden="true"><span style={{ inlineSize: i.value > 0 ? `${Math.max(2, Math.min(100, (i.value / top) * 100))}%` : "0%", background: i.color ?? "var(--mx-chart-1)" }} /></span>
            {i.sub ? <span className="mx-barlist-sub">{i.sub}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** One stacked bar for parts of a whole, with a legend that prints each share. */
export function StackedBar({ segments, ariaLabel }: { segments: { label: string; value: number; color: string; display?: string }[]; ariaLabel: string }) {
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  return (
    <div className="mx-stacked">
      <div className="mx-stacked-bar" role="img" aria-label={ariaLabel}>
        {segments.map((s) => (s.value > 0 ? <span key={s.label} style={{ flexGrow: s.value, background: s.color }} /> : null))}
      </div>
      <ul className="mx-stacked-legend">
        {segments.map((s) => (
          <li key={s.label}><span className="mx-swatch" style={{ background: s.color }} aria-hidden="true" />{s.label}<strong>{s.display ?? (total ? `${Math.round((s.value / total) * 100)}%` : "0%")}</strong></li>
        ))}
      </ul>
    </div>
  );
}

/** Row of dots for a 1 to 5 level, e.g. confidence. */
export function Pips({ value, max = 5, label }: { value: number; max?: number; label: string }) {
  return (
    <span className="mx-pips" role="img" aria-label={`${label}: ${value} of ${max}`}>
      {Array.from({ length: max }, (_, i) => <i key={i} data-on={i < value ? "true" : "false"} />)}
    </span>
  );
}

/** Round status light for health lists. Always shown with text. */
export function StatusDot({ tone }: { tone: "success" | "warning" | "danger" | "neutral" }) {
  return <span className="mx-dot" data-tone={tone} aria-hidden="true" />;
}

const CREATIVE_BG: Record<ChannelKey, [string, string]> = { meta: ["#e9efff", "#cfdcff"], tiktok: ["#f3e9f8", "#e1cdee"], google: ["#fff1da", "#fbdca5"], shopify: ["#e6f4ec", "#c8e6d6"], bosta: ["#fde9e7", "#f8cfcb"], paymob: ["#e9efff", "#cfdcff"], kashier: ["#fff1da", "#fbdca5"] };

/** Ad creative preview: the product on a channel-tinted frame with the ad name, a play mark for video, and a fatigue ribbon. */
export function CreativeThumb({ productId, productTitle, channel, name, video = false, fatigued = false, size = "md" }: { productId?: string | null; productTitle: string; channel: string; name: string; video?: boolean; fatigued?: boolean; size?: "sm" | "md" | "lg" }) {
  const ch = (channel in CHANNELS ? channel : "meta") as ChannelKey;
  const [a, b] = CREATIVE_BG[ch];
  return (
    <div className={`mx-creative-thumb mx-creative-thumb-${size}`} style={{ background: `linear-gradient(145deg, ${a}, ${b})` }} data-creative={name}>
      <div className="mx-creative-art"><ProductImage productId={productId} title={`${productTitle} in the ad “${name}”`} size="fill" rounded={false} /></div>
      <span className="mx-creative-chip"><ChannelMark channel={channel} size={18} /></span>
      {video ? <span className="mx-creative-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14"><path d="M8 5v14l11-7z" fill="currentColor" /></svg></span> : null}
      {fatigued ? <span className="mx-creative-flag">Fatigued</span> : null}
    </div>
  );
}

export type { ProductImageSize };
