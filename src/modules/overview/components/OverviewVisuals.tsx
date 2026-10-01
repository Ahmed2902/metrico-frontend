import type { CSSProperties } from "react";
import { formatNumber } from "@/shared/lib/format";

const chartColors = [
  "var(--stride-chart-1)",
  "var(--stride-chart-2)",
  "var(--stride-chart-3)",
  "var(--stride-chart-4)",
  "var(--stride-chart-5)",
  "var(--stride-chart-6)",
];

export function OrderMixDonut({ segments }: { segments: Array<{ label: string; value: number }> }) {
  const total = segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0);
  let offset = 0;
  return (
    <div className="home-order-mix">
      <div className="home-order-donut">
        <svg viewBox="0 0 160 160" role="img" aria-label={`Customer order mix: ${segments.map((segment) => `${segment.label}: ${formatNumber(segment.value)}`).join(", ")}`}>
          <circle cx="80" cy="80" r="66" fill="none" stroke="var(--v3-border)" strokeWidth="12" />
          {segments.map((segment, index) => {
            const share = total > 0 ? Math.max(0, segment.value) / total * 100 : 0;
            const start = offset;
            offset += share;
            return <circle key={segment.label} cx="80" cy="80" r="66" fill="none" stroke={chartColors[index % chartColors.length]} strokeWidth="12" strokeLinecap="round" pathLength="100" strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={-start} transform="rotate(-90 80 80)" />;
          })}
        </svg>
        <div><strong>{formatNumber(total)}</strong><span>Customer orders</span></div>
      </div>
      <div className="home-order-legend">
        {segments.map((segment, index) => <span key={segment.label}><i style={{ background: chartColors[index % chartColors.length] }} />{segment.label.replace(" customer orders", "").replace(" orders", "")} <strong>{total > 0 ? `${Math.round(segment.value / total * 100)}%` : "—"}</strong></span>)}
      </div>
    </div>
  );
}

export function SessionFunnel({ steps }: { steps: Array<{ label: string; value: number }> }) {
  const maximum = Math.max(1, ...steps.map((step) => step.value));
  const initial = steps[0]?.value ?? 0;
  return (
    <div className="home-session-funnel" role="group" aria-label="Sessions through purchase">
      {steps.map((step) => {
        const rate = initial > 0 ? step.value / initial * 100 : null;
        return (
          <div className="home-session-step" key={step.label}>
            <div className="home-session-column">
              <div className="home-session-bars" style={{ "--funnel-height": `${Math.max(0, step.value) / maximum * 100}%` } as CSSProperties}>
                <span>{rate == null ? "—" : `${Number(rate.toFixed(1))}%`}</span>
                {Array.from({ length: 7 }, (_, index) => <i key={index} aria-hidden="true" />)}
              </div>
            </div>
            <span>{step.label}</span>
            <strong>{formatNumber(step.value)}</strong>
          </div>
        );
      })}
    </div>
  );
}

export function AcquisitionSources({ items }: { items: Array<{ label: string; value: number; displayValue: string; meta: string }> }) {
  const total = items.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  if (!items.length) return <div className="v3-chart-empty">No supported paid-platform sessions were observed in this period.</div>;
  return (
    <div className="home-acquisition-sources">
      <div className="home-source-total"><strong>{formatNumber(total)}</strong><span>Observed paid sessions</span></div>
      <div className="home-source-stack" aria-hidden="true">
        {items.map((item, index) => <i key={item.label} style={{ flex: Math.max(0, item.value), background: chartColors[index % chartColors.length] }} />)}
      </div>
      <div className="home-source-list">
        {items.map((item, index) => <div key={item.label} title={item.meta}><i style={{ background: chartColors[index % chartColors.length] }} /><span>{item.label}</span><strong>{item.displayValue}</strong></div>)}
      </div>
    </div>
  );
}
