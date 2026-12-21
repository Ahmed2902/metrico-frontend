import { useEffect, useId, useRef, useState } from "react";
import type { Formatter, MetricSeries } from "./metric";

/* This period against the previous one, bars or a line, the previous period as a lighter layer. A day with no value is a gap, never a zero.
   A table with the same points is provided for assistive technology, and every bar and point carries its value as a tooltip. */
const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const compact = (n: number) => (Math.abs(n) >= 1_000_000 ? `${Number((n / 1_000_000).toFixed(1))}M` : Math.abs(n) >= 1000 ? `${Number((n / 1000).toFixed(1))}K` : String(Number(n.toFixed(1))));
const niceMax = (v: number) => { const p = 10 ** Math.floor(Math.log10(v || 1)); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };

export function CompareChart({ series, format, mode = "bars", ariaLabel, currentLabel = "This period", previousLabel = "Previous period", height = 180 }: { series: MetricSeries; format: Formatter; mode?: "bars" | "line"; ariaLabel: string; currentLabel?: string; previousLabel?: string; height?: number }) {
  const id = useId().replace(/:/g, "");
  const wrap = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => { const w = Math.round(e?.contentRect.width ?? 0); if (w > 160) setW(w); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const n = series.current.length;
  if (n === 0) return <p className="mx-note" style={{ margin: 0 }}>No days in this period.</p>;
  const padL = 44, padR = 10, padT = 10, padB = 26;
  const all = [...series.current, ...series.previous].map((p) => p.value).filter((v): v is number => v !== null);
  const top = niceMax(Math.max(1, ...all));
  const plotW = W - padL - padR, plotH = height - padT - padB;
  const slot = plotW / n;
  const y = (v: number) => padT + (1 - v / top) * plotH;
  const x = (i: number) => padL + slot * i + slot / 2;
  const hasPrevious = series.previous.some((p) => p.value !== null);
  const barW = Math.max(2, Math.min(22, slot * (hasPrevious ? 0.36 : 0.6)));
  const path = (points: MetricSeries["current"]) => {
    let d = ""; let open = false;
    points.forEach((p, i) => { if (p.value === null) { open = false; return; } d += `${open ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`; open = true; });
    return d;
  };
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 70))));
  const cur = hover === null ? null : series.current[hover]!;
  const prev = hover === null ? null : series.previous[hover];
  return (
    <div className="mx-compare" ref={wrap}>
      <ul className="mx-compare-legend" aria-hidden="true">
        <li><span className="mx-swatch" data-layer="current" />{currentLabel}</li>
        {hasPrevious ? <li><span className="mx-swatch" data-layer="previous" />{previousLabel}</li> : null}
      </ul>
      <div className="mx-compare-plot" style={{ position: "relative" }} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${height}`} width={W} height={height} role="img" aria-label={ariaLabel} className="mx-compare-svg" data-mode={mode} onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor((e.clientX - r.left - padL) / slot); setHover(i >= 0 && i < n ? i : null); }}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="var(--mx-chart-grid)" strokeDasharray={t === 0 ? undefined : "3 4"} />
              <text x={padL - 8} y={y(t) + 4} fontSize="11" textAnchor="end" fill="var(--mx-text-muted)">{compact(t)}</text>
            </g>
          ))}
          {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={padT} y2={y(0)} stroke="var(--mx-text-muted)" strokeOpacity="0.4" /> : null}
          {mode === "bars" ? series.current.map((p, i) => {
            const q = series.previous[i];
            return (
              <g key={`${id}-${p.date}`}>
                {q && q.value !== null ? <rect data-layer="previous" className="mx-bar" style={{ "--i": i } as React.CSSProperties} x={x(i) - (hasPrevious ? barW : barW / 2)} y={y(q.value)} width={barW} height={Math.max(1, y(0) - y(q.value))} rx="3" fill="var(--mx-chart-1)" opacity="0.28"><title>{`${q.date}: ${format(q.value)}`}</title></rect> : null}
                {p.value !== null ? <rect data-layer="current" className="mx-bar" data-dim={hover !== null && hover !== i ? "true" : undefined} style={{ "--i": i } as React.CSSProperties} x={x(i) - (hasPrevious ? 0 : barW / 2)} y={y(p.value)} width={barW} height={Math.max(1, y(0) - y(p.value))} rx="3" fill="var(--mx-chart-1)"><title>{`${p.date}: ${format(p.value)}`}</title></rect> : null}
              </g>
            );
          }) : (
            <g key={`${series.current[0]?.date}-${n}`} className="mx-reveal">
              <defs><linearGradient id={`${id}-g`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--mx-chart-1)" stopOpacity="0.22" /><stop offset="1" stopColor="var(--mx-chart-1)" stopOpacity="0" /></linearGradient></defs>
              {hasPrevious ? <path data-layer="previous" d={path(series.previous)} fill="none" stroke="var(--mx-chart-1)" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="5 4" /> : null}
              <path d={`${path(series.current)}L${x(n - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z`} fill={`url(#${id}-g)`} stroke="none" />
              <path data-layer="current" d={path(series.current)} fill="none" stroke="var(--mx-chart-1)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
              {hover !== null && cur && cur.value !== null ? <circle cx={x(hover)} cy={y(cur.value)} r="4" fill="var(--mx-surface)" stroke="var(--mx-chart-1)" strokeWidth="2" /> : null}
            </g>
          )}
          {series.current.map((p, i) => { const lastShown = Math.floor((n - 1) / labelEvery) * labelEvery; const show = i === 0 || (i % labelEvery === 0 && !(i === lastShown && n - 1 - i > 0 && n - 1 - i < labelEvery * 0.7)) || (i === n - 1 && n - 1 - lastShown >= labelEvery * 0.7) || (i === n - 1 && n - 1 === lastShown); return show ? <text key={p.date} x={x(i)} y={height - 8} fontSize="11" textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fill="var(--mx-text-muted)">{short(p.date)}</text> : null; })}
        </svg>
        {cur ? (
          <div className="mx-compare-tip" role="status" style={{ position: "absolute", insetBlockStart: 0, insetInlineStart: Math.min(Math.max(x(hover!) + 10, 0), W - 170), pointerEvents: "none" }}>
            <strong>{short(cur.date)}</strong>
            <span>{cur.value === null ? "No data" : format(cur.value)}</span>
            {prev && prev.value !== null ? <span className="mx-note">{short(prev.date)}: {format(prev.value)}</span> : null}
          </div>
        ) : null}
      </div>
      <div className="mx-visually-hidden"><table>
        <caption>{ariaLabel}</caption>
        <thead><tr><th scope="col">Day</th><th scope="col">{currentLabel}</th><th scope="col">{previousLabel}</th></tr></thead>
        <tbody>{series.current.map((p, i) => <tr key={p.date}><th scope="row">{p.date}</th><td>{p.value === null ? "Unknown" : format(p.value)}</td><td>{series.previous[i]?.value == null ? "No data" : format(series.previous[i]!.value as number)}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}
