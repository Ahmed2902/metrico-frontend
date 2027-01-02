"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { moneyAllowed } from "@/shared/lib/money-access";
import { RestrictedState } from "./Restricted";
import { EmptyChart } from "./kit/EmptyChart";

export type PerfMetric = {
  key: string;
  label: string;
  color: string;
  /** One value per date. A day nothing is known of is null: it is a gap in the line, never a 0. */
  values: (number | null)[];
  /** The days that are drawn with only their known part: they are marked. */
  partial?: boolean[];
  /** Full value for tooltips and the headline, e.g. "EGP 12,400". */
  format: (value: number) => string;
  /** Short value for the axis, e.g. "12k". */
  axis?: (value: number) => string;
  /** Headline number for the whole period. Defaults to the sum of the values, so a running total must give its own. */
  headline?: string;
  change?: { text: string; direction: "up" | "down" | "flat"; neutral?: boolean };
  /** Small note under the headline, e.g. the data source label. */
  note?: string;
  /** The metric is money (sales, spend, profit, value): roles that may not see money do not get it. */
  money?: boolean;
};

const defaultAxis = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}m`;
  if (a >= 1_000) return `${+(n / 1_000).toFixed(a >= 100_000 ? 0 : 1)}k`;
  return String(Math.round(n));
};

/** One-metric trend chart: headline number with change, metric switch, filled area, hover and keyboard inspection. */
export function PerformanceChart({ title, dates, labels, longLabels, metrics: allMetrics, initial, height = 280, emptyText = "No figures for these dates yet." }: { title: string; dates: string[]; labels: string[]; longLabels: string[]; metrics: PerfMetric[]; initial?: string; height?: number; /** Said in the chart when it has no figures. */ emptyText?: string }) {
  const uid = useId().replace(/:/g, "");
  // Money metrics are left out for a role that may not see money; if nothing is left the chart says so.
  const metrics = moneyAllowed() ? allMetrics : allMetrics.filter((m) => !m.money);
  const [key, setKey] = useState(initial ?? metrics[0]?.key ?? "");
  const [active, setActive] = useState<number | null>(null);
  // Draw at the real pixel width so axis text stays readable on any screen.
  const plotRef = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(720);
  useEffect(() => {
    const el = plotRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => { const w = Math.round(entry?.contentRect.width ?? 0); if (w > 200) setBoxWidth(w); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const metric = metrics.find((m) => m.key === key) ?? metrics[0];
  if (!metric && allMetrics.length > 0) return <RestrictedState title={title} />;
  if (!metric) return <EmptyChart text={emptyText} height={height} />;

  const values = metric.values;
  const width = boxWidth;
  const left = 52, right = 18, top = 16, bottom = 34;
  const pw = width - left - right;
  const ph = height - top - bottom;
  const known = values.filter((v): v is number => v !== null);
  const lastKnown = values.reduce<number>((acc, v, i) => (v === null ? acc : i), values.length - 1);
  const max = Math.max(...known, 1);
  const min = Math.min(...known, 0);
  const span = max - min || 1;
  const x = (i: number) => left + (i / Math.max(1, values.length - 1)) * pw;
  const y = (v: number) => top + ph - ((v - min) / span) * ph;
  // The line is drawn in runs of known days; a null day breaks it.
  const runs: { i: number; v: number }[][] = [];
  values.forEach((v, i) => { if (v === null) { runs.push([]); return; } if (runs.length === 0) runs.push([]); runs[runs.length - 1]!.push({ i, v }); });
  const solid = runs.filter((r) => r.length > 0);
  const pts = (r: { i: number; v: number }[]) => r.map((p) => `${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const base = y(Math.max(min, 0));
  const axis = metric.axis ?? defaultAxis;
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((r) => min + span * r);
  const inspect = active ?? lastKnown;
  const tipPct = (inspect / Math.max(1, values.length - 1)) * 100;
  const total = metric.headline ?? (known.length === 0 ? "—" : metric.format(known.reduce((t, v) => t + v, 0)));
  const stride = Math.max(1, Math.ceil(dates.length / Math.max(2, Math.floor((width - left - right) / 74))));

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width) return;
    setActive(Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (values.length - 1)));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") { setActive(null); return; }
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const cur = active ?? values.length - 1;
    setActive(e.key === "Home" ? 0 : e.key === "End" ? values.length - 1 : e.key === "ArrowLeft" ? Math.max(0, cur - 1) : Math.min(values.length - 1, cur + 1));
  };

  return (
    <div className="mx-perf" data-testid="performance-chart">
      <div className="mx-perf-head">
        <div>
          <span className="mx-perf-title">{title} · {metric.label}</span>
          <div className="mx-perf-headline">
            <strong>{total}</strong>
            {metric.change ? <span className="mx-kpi-delta" data-direction={metric.change.neutral ? "neutral" : metric.change.direction}>{metric.change.direction === "up" ? "▲ " : metric.change.direction === "down" ? "▼ " : "– "}{metric.change.text}</span> : null}
          </div>
          {metric.note ? <span className="mx-perf-note">{metric.note}</span> : null}
        </div>
        <div className="mx-segmented" role="group" aria-label="Metric shown in the chart">
          {metrics.map((m) => (
            <button key={m.key} type="button" aria-pressed={m.key === key} onClick={() => { setKey(m.key); setActive(null); }}>{m.label}</button>
          ))}
        </div>
      </div>
      {metric.partial?.some((v, i) => v && values[i] !== null) ? <span className="mx-perf-note mx-part-key"><span className="mx-swatch" data-layer="part" aria-hidden="true" /> Some days are not complete</span> : null}
      <div className="mx-perf-plot" ref={plotRef} tabIndex={0} role="group" aria-label={`${metric.label} chart. Use the left and right arrow keys to inspect each day.`} onKeyDown={onKey} onBlur={() => setActive(null)}>
        <span className="mx-visually-hidden" aria-live="polite">{active === null ? "Chart ready for inspection." : `${longLabels[inspect]}: ${values[inspect] == null ? "not known yet" : `${metric.format(values[inspect]!)}${metric.partial?.[inspect] ? ", not complete," : ""}`} ${metric.label.toLowerCase()}`}</span>
        {known.length === 0 ? <EmptyChart from={dates[0]} to={dates[dates.length - 1]} text={emptyText} height={height} /> : <svg viewBox={`0 0 ${width} ${height}`} width={width} role="img" aria-label={`${metric.label} by day, ${longLabels[0] ?? ""} to ${longLabels[longLabels.length - 1] ?? ""}. Total ${total}.`} onPointerMove={onMove} onPointerLeave={() => setActive(null)} className="mx-perf-svg">
          <defs>
            <linearGradient id={`pf-${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={metric.color} stopOpacity=".22" /><stop offset="1" stopColor={metric.color} stopOpacity="0" /></linearGradient>
          </defs>
          {ticks.map((t, i) => {
            const yy = top + (ph / (ticks.length - 1)) * i;
            return (
              <g key={i}>
                <line x1={left} x2={width - right} y1={yy} y2={yy} stroke="var(--mx-chart-grid)" strokeDasharray={i === ticks.length - 1 ? undefined : "3 5"} vectorEffect="non-scaling-stroke" />
                <text x={left - 9} y={yy + 4} textAnchor="end" fill="var(--mx-text-muted)" fontSize="11">{axis(t)}</text>
              </g>
            );
          })}
          {min < 0 ? <line x1={left} x2={width - right} y1={y(0)} y2={y(0)} stroke="var(--mx-border-strong)" vectorEffect="non-scaling-stroke" /> : null}
          <g key={metric.key} className="mx-reveal">{solid.map((r, k) => <polygon key={`a${k}`} points={`${x(r[0]!.i)},${base} ${pts(r)} ${x(r[r.length - 1]!.i)},${base}`} fill={`url(#pf-${uid})`} />)}
          {solid.map((r, k) => (r.length > 1 ? <polyline key={`l${k}`} points={pts(r)} fill="none" stroke={metric.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /> : <circle key={`l${k}`} cx={x(r[0]!.i)} cy={y(r[0]!.v)} r="2.5" fill={metric.color} />))}</g>
          {active !== null ? <line x1={x(inspect)} x2={x(inspect)} y1={top} y2={top + ph} stroke="var(--mx-border-strong)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" /> : null}
          {values.map((v, i) => (metric.partial?.[i] && v !== null ? <circle key={`p${i}`} data-part="true" cx={x(i)} cy={y(v)} r="3.4" fill="var(--mx-card)" stroke={metric.color} strokeWidth="1.8" strokeDasharray="2 1.6" /> : null))}
          {values[inspect] != null ? <circle cx={x(inspect)} cy={y(values[inspect]!)} r="5" fill="var(--mx-surface)" stroke={metric.color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" /> : null}
          {dates.map((d, i) => ((i % stride === 0 && dates.length - 1 - i >= Math.ceil(stride * 0.75)) || i === dates.length - 1 ? (
            <text key={d} x={x(i)} y={height - 10} textAnchor={i === 0 ? "start" : i === dates.length - 1 ? "end" : "middle"} fill="var(--mx-text-muted)" fontSize="11">{labels[i]}</text>
          ) : null))}
        </svg>}
        {active !== null && known.length > 0 ? (
          <div className="mx-perf-tip" style={{ insetInlineStart: `calc(${tipPct}% + 10px)`, transform: tipPct > 68 ? "translateX(-108%)" : undefined }}>
            <span>{longLabels[inspect]}</span>
            <strong>{values[inspect] === null ? "Not known yet" : metric.format(values[inspect]!)}</strong>
            <span>{metric.label}{metric.partial?.[inspect] ? " · not complete" : ""}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
