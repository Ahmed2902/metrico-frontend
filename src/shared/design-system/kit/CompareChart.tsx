import { UnknownValue } from "../ValueStates";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { comparedLabel, useComparedTo, useComparisonShown } from "./comparison";
import { EmptyChart } from "./EmptyChart";
import { PartHatch } from "./PartHatch";
import { drawnValue, isPartDay, type Formatter, type MetricSeries } from "./metric";

/* This period against the previous one, bars or a line, the previous period as a lighter layer. A day that is only partly known is drawn with its known part, striped, and a day with nothing known is a gap, never a zero.
   A table with the same points is provided for assistive technology, and every bar and point carries its value as a tooltip. */
const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const compact = (n: number) => (Math.abs(n) >= 1_000_000 ? `${Number((n / 1_000_000).toFixed(1))}M` : Math.abs(n) >= 1000 ? `${Number((n / 1000).toFixed(1))}K` : String(Number(n.toFixed(1))));
const niceMax = (v: number) => { const p = 10 ** Math.floor(Math.log10(v || 1)); const f = v / p; return ([1, 1.2, 1.6, 2, 2.4, 3.2, 4, 6, 8].find((s) => f <= s) ?? 10) * p; };
const niceStep = (v: number) => { const p = 10 ** Math.floor(Math.log10(v || 1)); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };

export function CompareChart({ series: given, format, mode = "bars", ariaLabel, currentLabel = "This period", previousLabel: wantedLabel, height = 180, emptyText = "No figures for these dates yet.", emptyAction }: { series: MetricSeries; format: Formatter; mode?: "bars" | "line"; ariaLabel: string; currentLabel?: string; previousLabel?: string; height?: number; /** Said in the graph when it has no figures. */ emptyText?: string; emptyAction?: ReactNode }) {
  const id = useId().replace(/:/g, "");
  const wrap = useRef<HTMLDivElement>(null);
  const shown = useComparisonShown();
  const against = useComparedTo(), previousLabel = wantedLabel ?? comparedLabel(against);
  const [W, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => { const w = Math.round(e?.contentRect.width ?? 0); if (w > 160) setW(w); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // From here on a day's value is what is drawn for it; `part` says which days are not complete.
  const part = given.current.map(isPartDay), someParts = part.some(Boolean);
  const series = { current: given.current.map((p) => ({ date: p.date, value: drawnValue(p) })), previous: given.previous.map((p) => ({ date: p.date, value: drawnValue(p) })) };
  const n = series.current.length;
  if (series.current.every((p) => p.value === null)) return <div className="mx-compare" ref={wrap}><EmptyChart from={series.current[0]?.date} to={series.current[n - 1]?.date} text={emptyText} action={emptyAction} height={height} /></div>;
  const padL = 44, padR = 10, padT = 10, padB = 26;
  const all = [...series.current, ...series.previous].map((p) => p.value).filter((v): v is number => v !== null);
  // A day can be below zero (a loss): the scale then reaches down to it, and the bar hangs from the zero line.
  const lowest = Math.min(0, ...all);
  const highest = Math.max(1, ...all);
  const step = lowest < 0 ? niceStep((highest - lowest) / 5) : niceMax(highest) / 4;
  const top = lowest < 0 ? Math.ceil(highest / step) * step : step * 4;
  const bottom = lowest < 0 ? -Math.ceil(-lowest / step) * step : 0;
  const plotW = W - padL - padR, plotH = height - padT - padB;
  const slot = plotW / n;
  const y = (v: number) => padT + ((top - v) / (top - bottom)) * plotH;
  const x = (i: number) => padL + slot * i + slot / 2;
  const hasPrevious = shown && series.previous.some((p) => p.value !== null);
  const barW = Math.max(3, Math.min(20, slot * 0.62));
  const radius = Math.min(6, barW / 2);
  const path = (points: MetricSeries["current"]) => {
    let d = ""; let open = false;
    points.forEach((p, i) => { if (p.value === null) { open = false; return; } d += `${open ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`; open = true; });
    return d;
  };
  /** The fill under each unbroken run of days, so it ends where the line ends. */
  const area = (points: MetricSeries["current"]) => {
    let d = ""; let start = -1;
    points.forEach((p, i) => {
      if (p.value !== null && start < 0) start = i;
      if (start >= 0 && (p.value === null || i === points.length - 1)) {
        const end = p.value === null ? i - 1 : i;
        if (end > start) d += `${points.slice(start, end + 1).map((q, k) => `${k ? "L" : "M"}${x(start + k).toFixed(1)},${y(q.value as number).toFixed(1)}`).join("")}L${x(end).toFixed(1)},${y(0)}L${x(start).toFixed(1)},${y(0)}Z`;
        start = -1;
      }
    });
    return d;
  };
  const ticks = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, i) => bottom + i * step);
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 70))));
  const cur = hover === null ? null : series.current[hover]!;
  const prev = hover === null ? null : series.previous[hover];
  return (
    <div className="mx-compare" ref={wrap}>
      <ul className="mx-compare-legend" aria-hidden="true">
        <li><span className="mx-swatch" data-layer="current" />{currentLabel}</li>
        {hasPrevious ? <li><span className="mx-swatch" data-layer="previous" data-mark={mode === "bars" ? "true" : undefined} />{previousLabel}</li> : null}
        {someParts ? <li><span className="mx-swatch" data-layer="part" />Not complete</li> : null}
      </ul>
      <div className="mx-compare-plot" style={{ position: "relative" }} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${height}`} width={W} height={height} role="img" aria-label={ariaLabel} className="mx-compare-svg" data-mode={mode} onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor((e.clientX - r.left - padL) / slot); setHover(i >= 0 && i < n ? i : null); }}>
          {someParts ? <defs><PartHatch id={`${id}-part`} color="var(--mx-chart-1)" /><PartHatch id={`${id}-part-loss`} color="var(--mx-danger)" /></defs> : null}
          {ticks.map((t) => (
            <g key={Math.round(t * 1000)}>
              <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="var(--mx-chart-grid)" strokeDasharray={Math.abs(t) < step / 1000 ? undefined : "3 4"} />
              <text x={padL - 8} y={y(t) + 4} fontSize="11" textAnchor="end" fill="var(--mx-text-muted)">{compact(t)}</text>
            </g>
          ))}
          {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={padT} y2={y(0)} stroke="var(--mx-text-muted)" strokeOpacity="0.4" /> : null}
          {mode === "bars" ? series.current.map((p, i) => {
            const q = series.previous[i];
            return (
              <g key={`${id}-${p.date}`}>
                {/* A full-height track, this period as the bar on it, and the previous period as a mark across it. */}
                <rect data-layer="track" x={x(i) - barW / 2} y={padT} width={barW} height={plotH} rx={radius} fill="var(--mx-surface-muted)" />
                {p.value !== null && p.value !== 0 ? <rect data-layer="current" data-part={part[i] ? "true" : undefined} data-negative={p.value < 0 ? "true" : undefined} className="mx-bar" data-dim={hover !== null && hover !== i ? "true" : undefined} style={{ "--i": i } as React.CSSProperties} x={x(i) - barW / 2} y={Math.min(y(0), y(p.value))} width={barW} height={Math.max(2, Math.abs(y(0) - y(p.value)))} rx={radius} fill={part[i] ? `url(#${id}-part${p.value < 0 ? "-loss" : ""})` : p.value < 0 ? "var(--mx-danger)" : "var(--mx-chart-1)"}><title>{`${p.date}: ${format(p.value)}${part[i] ? ", not complete" : ""}`}</title></rect> : null}
                {q && q.value !== null ? <rect data-layer="previous" x={x(i) - barW / 2 - 1.5} y={y(q.value) - 1.25} width={barW + 3} height="2.5" rx="1.25" fill="var(--mx-text)" opacity="0.55"><title>{`${q.date}: ${format(q.value)}`}</title></rect> : null}
              </g>
            );
          }) : (
            <g key={`${series.current[0]?.date}-${n}`} className="mx-reveal">
              <defs><linearGradient id={`${id}-g`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--mx-chart-1)" stopOpacity="0.22" /><stop offset="1" stopColor="var(--mx-chart-1)" stopOpacity="0" /></linearGradient></defs>
              {hasPrevious ? <path data-layer="previous" d={path(series.previous)} fill="none" stroke="var(--mx-chart-1)" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="5 4" /> : null}
              <path d={area(series.current)} fill={`url(#${id}-g)`} stroke="none" />
              <path data-layer="current" d={path(series.current)} fill="none" stroke="var(--mx-chart-1)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
              {series.current.map((p, i) => (part[i] && p.value !== null ? <circle key={p.date} data-part="true" cx={x(i)} cy={y(p.value)} r="3.2" fill="var(--mx-card)" stroke="var(--mx-chart-1)" strokeWidth="1.8" strokeDasharray="2 1.6" /> : null))}
              {hover !== null && cur && cur.value !== null ? <circle cx={x(hover)} cy={y(cur.value)} r="4" fill="var(--mx-surface)" stroke="var(--mx-chart-1)" strokeWidth="2" /> : null}
            </g>
          )}
          {series.current.map((p, i) => { const lastShown = Math.floor((n - 1) / labelEvery) * labelEvery; const show = i === 0 || (i % labelEvery === 0 && !(i === lastShown && n - 1 - i > 0 && n - 1 - i < labelEvery * 0.7)) || (i === n - 1 && n - 1 - lastShown >= labelEvery * 0.7) || (i === n - 1 && n - 1 === lastShown); return show ? <text key={p.date} x={x(i)} y={height - 8} fontSize="11" textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fill="var(--mx-text-muted)">{short(p.date)}</text> : null; })}
        </svg>
        {cur ? (
          <div className="mx-compare-tip" role="status" style={{ position: "absolute", insetBlockStart: 0, insetInlineStart: Math.min(Math.max(x(hover!) + 10, 0), W - 170), pointerEvents: "none" }}>
            <strong>{short(cur.date)}</strong>
            <span>{cur.value === null ? "No data" : format(cur.value)}</span>
            {part[hover!] ? <span className="mx-note">Not complete</span> : null}
            {prev && prev.value !== null ? <span className="mx-note">{short(prev.date)}: {format(prev.value)}</span> : null}
          </div>
        ) : null}
      </div>
      <div className="mx-visually-hidden"><table>
        <caption>{ariaLabel}</caption>
        <thead><tr><th scope="col">Day</th><th scope="col">{currentLabel}</th><th scope="col">{previousLabel}</th></tr></thead>
        <tbody>{series.current.map((p, i) => <tr key={p.date}><th scope="row">{p.date}</th><td>{p.value === null ? <UnknownValue /> : `${format(p.value)}${part[i] ? ", not complete" : ""}`}</td><td>{series.previous[i]?.value == null ? "No data" : format(series.previous[i]!.value as number)}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}
