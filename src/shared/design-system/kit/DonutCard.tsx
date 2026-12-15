import { groupSlices, type DonutItem } from "./slices";

const COLORS = ["var(--mx-chart-1)", "var(--mx-chart-2)", "var(--mx-chart-3)", "var(--mx-chart-4)", "var(--mx-chart-5)"];
const OTHER = "var(--mx-border-strong)";

/* Donut with a legend, for parts of a whole such as outcomes or channels. Shares are the ones the API sent. */
export function DonutCard({ items, centerValue, centerLabel, ariaLabel, maxSlices = 6, size = 148, thickness = 18, formatValue }: { items: DonutItem[]; centerValue: string; centerLabel: string; ariaLabel: string; maxSlices?: number; size?: number; thickness?: number; formatValue: (value: number) => string }) {
  const slices = groupSlices(items, maxSlices);
  const total = slices.reduce((s, i) => s + Math.max(0, i.value), 0);
  const r = (size - thickness) / 2, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="mx-donutcard">
      <div className="mx-donutcard-plot" style={{ inlineSize: size, blockSize: size }} role="img" aria-label={ariaLabel}>
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--mx-surface-muted)" strokeWidth={thickness} />
          {total > 0 ? slices.map((s, i) => {
            const len = (Math.max(0, s.value) / total) * c;
            const el = len > 0 ? <circle key={s.key} data-slice={s.key} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.key === "other" ? OTHER : COLORS[i % COLORS.length]} strokeWidth={thickness} strokeDasharray={`${Math.max(0, len - (slices.length > 1 ? 2 : 0))} ${c}`} strokeDashoffset={-offset} transform={`rotate(-90 ${size / 2} ${size / 2})`} /> : null;
            offset += len;
            return el;
          }) : null}
        </svg>
        <div className="mx-donutcard-center"><strong>{centerValue}</strong><span>{centerLabel}</span></div>
      </div>
      <ul className="mx-donutcard-legend" aria-label={`${ariaLabel}: legend`}>
        {slices.map((s, i) => (
          <li key={s.key} data-slice={s.key}>
            <span className="mx-swatch" style={{ background: s.key === "other" ? OTHER : COLORS[i % COLORS.length] }} aria-hidden="true" />
            <span className="mx-donutcard-name">{s.label}</span>
            <span className="mx-donutcard-val">{s.display || formatValue(s.value)}</span>
            <span className="mx-donutcard-share">{s.share === null ? "" : `${Number(s.share.toFixed(1))}%`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
