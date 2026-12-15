import { useId } from "react";
import type { Formatter, MetricSeries } from "./metric";

/* This period against the previous one, bars or a line, the previous period as a lighter layer. A day with no value is a gap, never a zero.
   A table with the same points is provided for assistive technology, and every bar and point carries its value as a tooltip. */
export function CompareChart({ series, format, mode = "bars", ariaLabel, currentLabel = "This period", previousLabel = "Previous period", height = 220 }: { series: MetricSeries; format: Formatter; mode?: "bars" | "line"; ariaLabel: string; currentLabel?: string; previousLabel?: string; height?: number }) {
  const id = useId().replace(/:/g, "");
  const n = series.current.length;
  if (n === 0) return <p className="mx-note" style={{ margin: 0 }}>No days in this period.</p>;
  const W = 640, padL = 8, padR = 8, padT = 12, padB = 22;
  const all = [...series.current, ...series.previous].map((p) => p.value).filter((v): v is number => v !== null);
  const max = Math.max(1, ...all);
  const plotW = W - padL - padR, plotH = height - padT - padB;
  const slot = plotW / n;
  const y = (v: number) => padT + (1 - v / max) * plotH;
  const x = (i: number) => padL + slot * i + slot / 2;
  const hasPrevious = series.previous.some((p) => p.value !== null);
  const barW = Math.max(2, Math.min(18, slot * (hasPrevious ? 0.38 : 0.62)));
  const path = (points: MetricSeries["current"]) => {
    let d = ""; let open = false;
    points.forEach((p, i) => { if (p.value === null) { open = false; return; } d += `${open ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`; open = true; });
    return d;
  };
  const first = series.current[0]!.date, last = series.current[n - 1]!.date;
  return (
    <div className="mx-compare">
      <ul className="mx-compare-legend" aria-hidden="true">
        <li><span className="mx-swatch" data-layer="current" />{currentLabel}</li>
        {hasPrevious ? <li><span className="mx-swatch" data-layer="previous" />{previousLabel}</li> : null}
      </ul>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} role="img" aria-label={ariaLabel} preserveAspectRatio="none" className="mx-compare-svg" data-mode={mode}>
        <line x1={padL} x2={W - padR} y1={y(0)} y2={y(0)} stroke="var(--mx-chart-grid)" />
        <line x1={padL} x2={W - padR} y1={y(max)} y2={y(max)} stroke="var(--mx-chart-grid)" strokeDasharray="3 4" />
        {mode === "bars" ? series.current.map((p, i) => {
          const q = series.previous[i];
          return (
            <g key={`${id}-${p.date}`}>
              {q && q.value !== null ? <rect data-layer="previous" x={x(i) - (hasPrevious ? barW : barW / 2)} y={y(q.value)} width={barW} height={Math.max(1, y(0) - y(q.value))} rx="2" fill="var(--mx-chart-1)" opacity="0.28"><title>{`${q.date}: ${format(q.value)} (previous period)`}</title></rect> : null}
              {p.value !== null ? <rect data-layer="current" x={x(i) - (hasPrevious ? 0 : barW / 2)} y={y(p.value)} width={barW} height={Math.max(1, y(0) - y(p.value))} rx="2" fill="var(--mx-chart-1)"><title>{`${p.date}: ${format(p.value)}`}</title></rect> : null}
            </g>
          );
        }) : (
          <>
            {hasPrevious ? <path data-layer="previous" d={path(series.previous)} fill="none" stroke="var(--mx-chart-1)" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" /> : null}
            <path data-layer="current" d={path(series.current)} fill="none" stroke="var(--mx-chart-1)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </>
        )}
        <text x={padL} y={height - 6} fontSize="11" fill="var(--mx-text-muted)">{first}</text>
        <text x={W - padR} y={height - 6} fontSize="11" fill="var(--mx-text-muted)" textAnchor="end">{last}</text>
      </svg>
      <div className="mx-visually-hidden"><table>
        <caption>{ariaLabel}</caption>
        <thead><tr><th scope="col">Day</th><th scope="col">{currentLabel}</th><th scope="col">{previousLabel}</th></tr></thead>
        <tbody>{series.current.map((p, i) => <tr key={p.date}><th scope="row">{p.date}</th><td>{p.value === null ? "Unknown" : format(p.value)}</td><td>{series.previous[i]?.value == null ? "No data" : format(series.previous[i]!.value as number)}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}
