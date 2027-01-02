import { UnknownValue } from "../ValueStates";
import { useId, useState } from "react";
import { EmptyChart } from "./EmptyChart";
import type { Formatter } from "./metric";
import { useWidth } from "./useWidth";

const compact = (n: number) => (Math.abs(n) >= 1_000_000 ? `${Number((n / 1_000_000).toFixed(1))}M` : Math.abs(n) >= 1000 ? `${Number((n / 1000).toFixed(1))}K` : String(Number(n.toFixed(0))));
const niceMax = (v: number) => { const p = 10 ** Math.floor(Math.log10(v || 1)); const f = v / p; return ([1, 1.2, 1.6, 2, 2.4, 3.2, 4, 6, 8].find((s) => f <= s) ?? 10) * p; };
export type PairPoint = { key: string; label: string; a: number | null; b: number | null; /** Which amounts are only the known part: they are drawn, and read "At least". */ atLeast?: { a?: boolean; b?: boolean } };

/* Two amounts over the same periods, as two filled lines on one scale. A period that is only partly known is drawn with its known part (`atLeast`), and one with nothing known is a gap, never 0. An amount under zero is drawn under the zero line. */
export function AreaPairChart({ points, labelA, labelB, colorA = "var(--mx-chart-1)", colorB = "var(--mx-chart-2)", format, ariaLabel, height = 250, waiting, lowerBound = true }: { points: PairPoint[]; labelA: string; labelB: string; colorA?: string; colorB?: string; format: Formatter; ariaLabel: string; height?: number; /** False when a known part can also be more than the whole, as a profit without all its costs is. */ lowerBound?: boolean; /** From this point on, figures are still coming in: a hatched band and a line of text. */ waiting?: { from: number; text: string } }) {
  const id = useId().replace(/:/g, "");
  const [wrap, W] = useWidth<HTMLDivElement>(720);
  const [hover, setHover] = useState<number | null>(null);
  const n = points.length;
  const values = points.flatMap((p) => [p.a, p.b]).filter((v): v is number => v !== null);
  if (values.length === 0) return <div className="mx-compare" ref={wrap}><EmptyChart text="No figures for these dates yet." height={height} /></div>;
  const top = niceMax(Math.max(1, ...values)), low = Math.min(0, ...values), bottom = low < 0 ? -niceMax(-low) : 0;
  const padL = 46, padR = 16, padT = 10, padB = 26, plotW = W - padL - padR, plotH = height - padT - padB;
  const x = (i: number) => (n === 1 ? padL + plotW / 2 : padL + (plotW * i) / (n - 1)), y = (v: number) => padT + (1 - (v - bottom) / (top - bottom)) * plotH;
  const runs = (pick: (p: PairPoint) => number | null) => { const out: { i: number; v: number }[][] = []; let cur: { i: number; v: number }[] = []; points.forEach((p, i) => { const v = pick(p); if (v === null) { if (cur.length) out.push(cur); cur = []; } else cur.push({ i, v }); }); if (cur.length) out.push(cur); return out; };
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 84))));
  const said = (v: number | null, part = false) => (v === null ? <UnknownValue /> : part ? (lowerBound ? `At least ${format(v)}` : `${format(v)}, not complete`) : format(v));
  const point = hover === null ? null : points[hover]!;
  // The band starts halfway to the point before, so a single last day is still a band.
  const bandX = !waiting ? 0 : waiting.from === 0 ? padL : (x(waiting.from) + x(waiting.from - 1)) / 2;
  return (
    <div className="mx-compare" ref={wrap}>
      <div style={{ position: "relative" }} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${height}`} width={W} height={height} role="img" aria-label={ariaLabel} className="mx-compare-svg" data-mode="pair" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = n === 1 ? 0 : Math.round(((e.clientX - r.left - padL) / plotW) * (n - 1)); setHover(i >= 0 && i < n ? i : null); }}>
          {(bottom < 0 ? [...(y(bottom) - y(0) >= 16 ? [bottom] : []), 0, top / 2, top] : [0, 0.25, 0.5, 0.75, 1].map((f) => f * top)).map((v) => <g key={v}><line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="var(--mx-chart-grid)" strokeDasharray={v === 0 ? undefined : "3 4"} /><text x={padL - 8} y={y(v) + 4} fontSize="11" textAnchor="end" fill="var(--mx-text-muted)">{compact(v)}</text></g>)}
          {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={padT} y2={y(0)} stroke="var(--mx-text-muted)" strokeOpacity="0.4" /> : null}
          {waiting && waiting.from < n ? <g data-testid="chart-waiting"><defs><pattern id={`${id}-w`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="var(--mx-text-muted)" strokeWidth="2" strokeOpacity="0.35" /></pattern></defs><rect x={bandX} y={padT} width={W - padR + 6 - bandX} height={plotH} fill={`url(#${id}-w)`} /></g> : null}
          <g key={`${points[0]?.key}-${n}`} className="mx-reveal">
            {([["a", colorA, (p: PairPoint) => p.a], ["b", colorB, (p: PairPoint) => p.b]] as const).map(([key, color, pick]) => (
              <g key={key} data-layer={key}>
                <defs><linearGradient id={`${id}-${key}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity="0.26" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
                {runs(pick).map((r) => { const line = r.map((q, k) => `${k ? "L" : "M"}${x(q.i).toFixed(1)},${y(q.v).toFixed(1)}`).join(""); return (
                  <g key={r[0]!.i}>
                    {r.length > 1 ? <><path d={`${line}L${x(r[r.length - 1]!.i).toFixed(1)},${y(0)}L${x(r[0]!.i).toFixed(1)},${y(0)}Z`} fill={`url(#${id}-${key})`} /><path d={line} fill="none" stroke={color} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" /></> : null}
                    {r.map((q) => (r.length === 1 || n <= 14 || hover === q.i || points[q.i]!.atLeast?.[key] ? <circle key={q.i} cx={x(q.i)} cy={y(q.v)} r={hover === q.i ? 5 : 3.6} fill="var(--mx-card)" stroke={color} strokeWidth="2.4" strokeDasharray={points[q.i]!.atLeast?.[key] ? "2 1.6" : undefined} data-part={points[q.i]!.atLeast?.[key] ? "true" : undefined} /> : null))}
                  </g>
                ); })}
              </g>
            ))}
          </g>
          {points.map((p, i) => ((i % every === 0 && (i === 0 || n - 1 - i >= every * 0.75)) || i === n - 1 ? <text key={p.key} x={x(i)} y={height - 8} fontSize="11" textAnchor={n === 1 ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fill="var(--mx-text-muted)">{p.label}</text> : null))}
        </svg>
        {point ? <div className="mx-compare-tip" role="status" style={{ position: "absolute", insetBlockStart: 0, insetInlineStart: Math.min(Math.max(x(hover!) + 10, 0), W - 190), pointerEvents: "none" }}><strong>{point.label}</strong><span>{labelA}: {said(point.a, point.atLeast?.a)}</span><span>{labelB}: {said(point.b, point.atLeast?.b)}</span>{waiting && hover! >= waiting.from ? <span>Ad spend not complete yet</span> : null}</div> : null}
      </div>
      {waiting && waiting.from < n ? <p className="mx-note mx-compare-waiting"><svg width="14" height="14" aria-hidden="true"><rect width="14" height="14" rx="3" fill={`url(#${id}-w)`} stroke="var(--mx-border-strong)" /></svg> {waiting.text}</p> : null}
      <div className="mx-visually-hidden"><table><caption>{ariaLabel}</caption><thead><tr><th scope="col">Period</th><th scope="col">{labelA}</th><th scope="col">{labelB}</th></tr></thead><tbody>{points.map((p) => <tr key={p.key}><th scope="row">{p.label}</th><td>{said(p.a, p.atLeast?.a)}</td><td>{said(p.b, p.atLeast?.b)}</td></tr>)}</tbody></table></div>
    </div>
  );
}
