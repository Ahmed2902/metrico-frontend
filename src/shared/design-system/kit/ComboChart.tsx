import { useEffect, useId, useRef, useState } from "react";
import { EmptyChart } from "./EmptyChart";
import { PartHatch } from "./PartHatch";
import { drawnValue, isPartDay, type Formatter, type MetricSeriesPoint } from "./metric";

const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const compact = (n: number) => (Math.abs(n) >= 1_000_000 ? `${Number((n / 1_000_000).toFixed(1))}M` : Math.abs(n) >= 1000 ? `${Number((n / 1000).toFixed(1))}K` : String(Number(n.toFixed(2))));
const niceMax = (v: number) => { const p = 10 ** Math.floor(Math.log10(v || 1)); const f = v / p; return ([1, 1.2, 1.6, 2, 2.4, 3.2, 4, 6, 8].find((s) => f <= s) ?? 10) * p; };

/* Two measures by day that belong together but not on one scale: bars read on the left axis, a line on the right one. The previous period of the line is a dashed line behind it.
   A day that is only partly known is drawn with its known part and marked; a day with nothing known has no bar and a gap in the line, never a zero. A table with the same points is there for assistive technology. */
export function ComboChart({ bars, line, linePrevious = [], barLabel, lineLabel, formatBar, formatLine, ariaLabel, height = 270, emptyText = "No figures for these dates yet." }: {
  bars: MetricSeriesPoint[]; line: MetricSeriesPoint[]; linePrevious?: MetricSeriesPoint[]; barLabel: string; lineLabel: string; formatBar: Formatter; formatLine: Formatter; ariaLabel: string; height?: number; /** Said in the graph when it has no figures. */ emptyText?: string;
}) {
  const id = useId().replace(/:/g, "");
  const wrap = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => { const w = Math.round(e?.contentRect.width ?? 0); if (w > 160) setW(w); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // The two series are matched by date: one of them may miss a day.
  const dates = [...new Set([...bars, ...line].map((p) => p.date))].sort();
  const n = dates.length;
  if (![...bars, ...line].some((p) => drawnValue(p) !== null)) return <div className="mx-compare" ref={wrap}><EmptyChart from={dates[0]} to={dates[n - 1]} text={emptyText} height={height} /></div>;
  const partBar = new Set(bars.filter(isPartDay).map((p) => p.date)), partLine = new Set(line.filter(isPartDay).map((p) => p.date));
  const barOf = new Map(bars.map((p) => [p.date, drawnValue(p)])), lineOf = new Map(line.map((p) => [p.date, drawnValue(p)]));
  const known = (v: number | null | undefined): v is number => typeof v === "number";
  const before = line.length === linePrevious.length ? new Map(line.map((p, i) => [p.date, drawnValue(linePrevious[i])])) : new Map<string, number | null>();
  const hasPrevious = [...before.values()].some(known);
  const padL = 44, padR = 40, padT = 10, padB = 26;
  const topBar = niceMax(Math.max(1, ...[...barOf.values()].filter(known)));
  const topLine = niceMax(Math.max(0.01, ...[...lineOf.values(), ...before.values()].filter(known)) * 1.15);
  const plotW = W - padL - padR, plotH = height - padT - padB, slot = plotW / n;
  const x = (i: number) => padL + slot * i + slot / 2;
  const yBar = (v: number) => padT + (1 - v / topBar) * plotH, yLine = (v: number) => padT + (1 - v / topLine) * plotH;
  const barW = Math.max(3, Math.min(20, slot * 0.62)), radius = Math.min(6, barW / 2);
  const path = (get: (d: string) => number | null | undefined) => {
    let d = "", open = false;
    dates.forEach((day, i) => { const v = get(day); if (!known(v)) { open = false; return; } d += `${open ? "L" : "M"}${x(i).toFixed(1)},${yLine(v).toFixed(1)}`; open = true; });
    return d;
  };
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 70))));
  const showLabel = (i: number) => (i % labelEvery === 0 && (i === 0 || n - 1 - i >= Math.ceil(labelEvery * 0.75))) || i === n - 1;
  const day = hover === null ? null : dates[hover]!;
  const said = (v: number | null | undefined, f: Formatter) => (known(v) ? f(v) : "No data");
  return (
    <div className="mx-compare" ref={wrap}>
      <ul className="mx-compare-legend" aria-hidden="true">
        <li><span className="mx-swatch" />{barLabel}</li>
        <li><span className="mx-swatch" data-layer="line" />{lineLabel}</li>
        {hasPrevious ? <li><span className="mx-swatch" data-layer="line-previous" />{lineLabel}, previous period</li> : null}
        {partBar.size + partLine.size > 0 ? <li><span className="mx-swatch" data-layer="part" />Not complete</li> : null}
      </ul>
      <div style={{ position: "relative" }} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${height}`} width={W} height={height} role="img" aria-label={ariaLabel} className="mx-compare-svg" data-mode="combo" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor((e.clientX - r.left - padL) / slot); setHover(i >= 0 && i < n ? i : null); }}>
          {partBar.size ? <defs><PartHatch id={`${id}-part`} color="var(--mx-chart-1)" /></defs> : null}
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <g key={f}>
              <line x1={padL} x2={W - padR} y1={padT + (1 - f) * plotH} y2={padT + (1 - f) * plotH} stroke="var(--mx-chart-grid)" strokeDasharray={f === 0 ? undefined : "3 4"} />
              <text x={padL - 8} y={padT + (1 - f) * plotH + 4} fontSize="11" textAnchor="end" fill="var(--mx-text-muted)">{compact(f * topBar)}</text>
              <text x={W - padR + 8} y={padT + (1 - f) * plotH + 4} fontSize="11" fill="var(--mx-text-muted)">{`${Number((f * topLine).toFixed(1))}×`}</text>
            </g>
          ))}
          {dates.map((d, i) => { const v = barOf.get(d); return (
            <g key={`${id}-${d}`}>
              <rect data-layer="track" x={x(i) - barW / 2} y={padT} width={barW} height={plotH} rx={radius} fill="var(--mx-surface-muted)" />
              {known(v) && v > 0 ? <rect data-layer="bar" data-part={partBar.has(d) ? "true" : undefined} className="mx-bar" data-dim={hover !== null && hover !== i ? "true" : undefined} style={{ "--i": i } as React.CSSProperties} x={x(i) - barW / 2} y={yBar(v)} width={barW} height={Math.max(2, yBar(0) - yBar(v))} rx={radius} fill={partBar.has(d) ? `url(#${id}-part)` : "var(--mx-chart-1)"}><title>{`${d}: ${formatBar(v)}`}</title></rect> : null}
            </g>
          ); })}
          <g key={`${dates[0]}-${n}`} className="mx-reveal">
            {hasPrevious ? <path data-layer="line-previous" d={path((d) => before.get(d))} fill="none" stroke="var(--mx-text-muted)" strokeWidth="1.6" strokeDasharray="4 4" strokeOpacity="0.75" /> : null}
            <path d={path((d) => lineOf.get(d))} fill="none" stroke="var(--mx-card)" strokeWidth="6" strokeLinejoin="round" />
            <path data-layer="line" d={path((d) => lineOf.get(d))} fill="none" stroke="var(--mx-chart-3)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
            {dates.map((d, i) => { const v = lineOf.get(d); return known(v) && (i % labelEvery === 0 || hover === i || n <= 7 || partLine.has(d)) ? <circle key={d} cx={x(i)} cy={yLine(v)} r={hover === i ? 5 : 3.6} fill="var(--mx-card)" stroke="var(--mx-chart-3)" strokeWidth="2.4" strokeDasharray={partLine.has(d) ? "2 1.6" : undefined} /> : null; })}
          </g>
          {dates.map((d, i) => (showLabel(i) ? <text key={d} x={x(i)} y={height - 8} fontSize="11" textAnchor="middle" fill="var(--mx-text-muted)">{short(d)}</text> : null))}
        </svg>
        {day ? (
          <div className="mx-compare-tip" role="status" style={{ position: "absolute", insetBlockStart: 0, insetInlineStart: Math.min(Math.max(x(hover!) + 10, 0), W - 180), pointerEvents: "none" }}>
            <strong>{short(day)}</strong>
            <span>{barLabel}: {said(barOf.get(day), formatBar)}</span>
            <span>{lineLabel}: {said(lineOf.get(day), formatLine)}</span>
            {partBar.has(day) || partLine.has(day) ? <span className="mx-note">Not complete</span> : null}
          </div>
        ) : null}
      </div>
      <div className="mx-visually-hidden"><table>
        <caption>{ariaLabel}</caption>
        <thead><tr><th scope="col">Day</th><th scope="col">{barLabel}</th><th scope="col">{lineLabel}</th><th scope="col">{lineLabel}, previous period</th></tr></thead>
        <tbody>{dates.map((d) => <tr key={d}><th scope="row">{d}</th><td>{said(barOf.get(d), formatBar)}</td><td>{said(lineOf.get(d), formatLine)}</td><td>{said(before.get(d), formatLine)}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}
