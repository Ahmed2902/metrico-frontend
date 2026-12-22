"use client";

import { ChannelMark } from "@/shared/design-system";
import { LineIcon, type LineIconName } from "@/shared/design-system/kit";

/* Cells for the funnel tables: a count with a thin bar for how much of the first step it is, a conversion pill, and an icon for the device or source. Only presentation: the counts and the conversion are the server's. */
const DEVICE: Record<string, LineIconName> = { mobile: "phone", desktop: "desktop", tablet: "tablet" };
const SOURCE_ICON: Record<string, LineIconName> = { organic: "leaf", direct: "arrow", email: "mail", referral: "link" };
const CHANNEL: Record<string, string> = { meta: "meta", facebook: "meta", instagram: "meta", tiktok: "tiktok", "google ads": "google", google: "google" };

export function RowLabel({ label, kind }: { label: string; kind: "segment" | "device" | "source" }) {
  const key = label.toLowerCase();
  const channel = kind === "source" ? CHANNEL[key] : undefined;
  const icon: LineIconName = kind === "device" ? DEVICE[key] ?? "help" : kind === "source" ? SOURCE_ICON[key] ?? "link" : "users";
  return (
    <span className="mx-fn-label">
      {channel ? <ChannelMark channel={channel} size={22} /> : <span className="mx-fn-icon" aria-hidden="true"><LineIcon name={icon} size={15} /></span>}
      <strong>{label}</strong>
    </span>
  );
}

export function StepCell({ value, of, tone }: { value: number; of: number; tone: "blue" | "teal" | "amber" | "green" }) {
  const width = of > 0 ? Math.max(3, Math.min(100, (value / of) * 100)) : 0;
  return (
    <span className="mx-fn-step">
      <span className="mx-fn-num">{value.toLocaleString("en-US")}</span>
      <span className="mx-fn-track" aria-hidden="true"><span data-tone={tone} style={{ inlineSize: `${width}%` }} /></span>
    </span>
  );
}

export function ConversionPill({ rate }: { rate: number | null }) {
  if (rate === null) return <span className="mx-unknown" data-value-state="unknown">—</span>;
  const tone = rate >= 0.03 ? "good" : rate >= 0.015 ? "mid" : "low";
  return <span className="mx-fn-pill" data-tone={tone}>{`${Number((rate * 100).toFixed(1))}%`}</span>;
}
