import { groupSlices, type DonutItem } from "./slices";

const COLORS = ["var(--mx-chart-1)", "var(--mx-chart-2)", "var(--mx-chart-3)", "var(--mx-chart-4)", "var(--mx-chart-6)", "var(--mx-chart-5)"];
const OTHER = "var(--mx-border-strong)";
const colorOf = (s: DonutItem, i: number) => s.color ?? (s.key === "other" ? OTHER : COLORS[i % COLORS.length]!);

/* Parts of a whole as a half circle, with a legend. The middle names the biggest part. Shares are the ones the API sent; the arc lengths are only a picture of the values. */
export function GaugeCard({ items, centerValue, centerLabel, ariaLabel, maxSlices = 6, keepOrder = false, legend = true, formatValue }: { items: DonutItem[]; /** Defaults to the biggest part's share. */ centerValue?: string; centerLabel?: string; ariaLabel: string; maxSlices?: number; /** Parts in the order given instead of biggest first. */ keepOrder?: boolean; /** False when the page lists the parts itself. */ legend?: boolean; formatValue: (value: number) => string }) {
  const slices = groupSlices(items, maxSlices, keepOrder);
  const drawn = slices.filter((s) => s.value > 0);
  const total = drawn.reduce((sum, s) => sum + s.value, 0);
  const R = 104, W = 18, cx = 130, cy = 122;
  // Round ends stick out by half the thickness, so the gap leaves room for them.
  const gap = drawn.length > 1 ? (W + 5) / R : 0;
  const room = Math.PI - gap * Math.max(0, drawn.length - 1);
  const at = (a: number) => `${(cx + R * Math.cos(a)).toFixed(2)},${(cy - R * Math.sin(a)).toFixed(2)}`;
  let angle = Math.PI;
  const biggest = slices[0];
  return (
    <div className="mx-gauge">
      <svg viewBox="0 0 260 134" role="img" aria-label={ariaLabel} className="mx-gauge-svg">
        {total === 0 ? <path d={`M${at(Math.PI)}A${R},${R} 0 0 1 ${at(0)}`} fill="none" stroke="var(--mx-surface-muted)" strokeWidth={W} strokeLinecap="round" /> : null}
        {drawn.map((s) => {
          const end = angle - Math.max(0.002, (room * s.value) / total);
          const d = `M${at(angle)}A${R},${R} 0 0 1 ${at(end)}`;
          angle = end - gap;
          return <path key={s.key} data-slice={s.key} d={d} fill="none" stroke={colorOf(s, slices.indexOf(s))} strokeWidth={W} strokeLinecap="round"><title>{`${s.label}: ${s.display || formatValue(s.value)}`}</title></path>;
        })}
        <text x={cx} y={cy - 26} textAnchor="middle" className="mx-gauge-value">{centerValue ?? (biggest && biggest.share !== null ? `${Number(biggest.share.toFixed(1))}%` : biggest ? biggest.display || formatValue(biggest.value) : "")}</text>
        <text x={cx} y={cy - 6} textAnchor="middle" className="mx-gauge-label">{centerLabel ?? biggest?.label ?? ""}</text>
      </svg>
      {legend ? <ul className="mx-gauge-legend" aria-label={`${ariaLabel}: legend`}>
        {slices.map((s, i) => (
          <li key={s.key} data-slice={s.key}>
            <span className="mx-swatch" style={{ background: colorOf(s, i) }} aria-hidden="true" />
            <span className="mx-gauge-name">{s.label}</span>
            <strong>{s.display || formatValue(s.value)}</strong>
            <span className="mx-gauge-share">{s.share === null ? "" : `${Number(s.share.toFixed(1))}%`}</span>
          </li>
        ))}
      </ul> : null}
    </div>
  );
}
