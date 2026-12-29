"use client";

import { UnknownValue } from "@/shared/design-system";
import { useState } from "react";
import { useWidth } from "@/shared/design-system/kit/useWidth";
import type { CashWeek } from "../cash-forecast.api";
import { axis, cashAmount, day, weekText } from "../cash-forecast.model";

const compact = (n: number) => { const a = Math.abs(n), s = n < 0 ? "-" : ""; return s + (a >= 1_000_000 ? `${Number((a / 1_000_000).toFixed(2))}M` : a >= 1000 ? `${Number((a / 1000).toFixed(1))}K` : String(Number(a.toFixed(2)))); };
const IN = "var(--mx-chart-1)", OUT = "var(--mx-chart-2)", BALANCE = "var(--mx-chart-4)", TIP = 240;
/** A bar from the zero line, rounded only at its far end. */
const column = (x: number, y0: number, y1: number, w: number) => { const r = Math.min(4, w / 2, Math.abs(y0 - y1)), d = y1 < y0 ? 1 : -1; return `M${x},${y0}V${y1 + d * r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + d * r}V${y0}Z`; };

/* Money in and out by week as bars and the balance at the end of each week as a line, on one scale because they are the same money. The kit's combo chart has two scales and starts at zero; a balance can go below it.
   A week whose balance is not known is a gap. Pointer, touch and arrow keys read one week; the table under it holds every figure. */
export function CashChart({ weeks, currency, lowLevel, firstLow }: { weeks: CashWeek[]; currency: string; lowLevel: number | null; /** Index of the first low week, or -1. */ firstLow: number }) {
  const [wrap, W] = useWidth<HTMLDivElement>(720);
  const [at, setAt] = useState<number | null>(null);
  const n = weeks.length, known = (v: number | null): v is number => v !== null;
  const hasBalance = weeks.some((w) => known(w.closing)), level = hasBalance ? lowLevel : null;
  const scale = axis([...weeks.flatMap((w) => [w.in.total, w.out.total, w.closing]).filter(known), ...(level === null ? [] : [level])]);
  const H = 290, padL = 50, padR = 12, padT = 26, padB = 26, plotW = W - padL - padR, plotH = H - padT - padB, slot = plotW / n;
  const x = (i: number) => padL + slot * (i + 0.5), y = (v: number) => padT + ((scale.max - v) / (scale.max - scale.min)) * plotH;
  const barW = Math.max(3, Math.min(16, slot * 0.34)), every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 62))));
  let line = "", open = false;
  weeks.forEach((w, i) => { if (!known(w.closing)) { open = false; return; } line += `${open ? "L" : "M"}${x(i).toFixed(1)},${y(w.closing).toFixed(1)}`; open = true; });
  const week = at === null ? undefined : weeks[at], said = (v: number | null) => (known(v) ? cashAmount(v, currency) : <UnknownValue />);
  const point = (e: React.PointerEvent<SVGSVGElement>) => { const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - padL) / slot); setAt(i >= 0 && i < n ? i : null); };
  const key = (e: React.KeyboardEvent) => {
    const to = { ArrowRight: Math.min(n - 1, (at ?? -1) + 1), ArrowLeft: Math.max(0, (at ?? n) - 1), Home: 0, End: n - 1 }[e.key];
    if (e.key === "Escape") setAt(null); else if (to !== undefined) { e.preventDefault(); setAt(to); }
  };
  const label = `Money in, money out${hasBalance ? " and the balance at the end of each week" : ""}, ${n} weeks${firstLow >= 0 ? `. The first low week is ${weekText(weeks[firstLow]!)}` : ""}`;
  return (
    <div className="mx-compare" ref={wrap}>
      <ul className="mx-compare-legend mx-cash-legend" aria-hidden="true">
        <li><span className="mx-swatch" style={{ background: IN }} />Money in</li>
        <li><span className="mx-swatch" style={{ background: OUT }} />Money out</li>
        {hasBalance ? <li><span className="mx-swatch" data-layer="line" style={{ background: BALANCE }} />Cash at the end of the week</li> : null}
        {level === null ? null : <li><span className="mx-cash-dash" />Lowest cash you are comfortable with: {cashAmount(level, currency)}</li>}
      </ul>
      <div className="mx-cash-plot" role="group" tabIndex={0} aria-label="Cash by week. Use the left and right arrow keys to read each week." onKeyDown={key} onBlur={() => setAt(null)} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(null); }}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={label} className="mx-compare-svg" data-testid="cash-chart" onPointerMove={point} onPointerDown={point}>
          {firstLow >= 0 ? <g data-layer="first-low"><rect x={padL + slot * firstLow} y={padT} width={slot} height={plotH} fill="var(--mx-warning-bg)" /><text x={Math.min(Math.max(x(firstLow), padL + 44), W - padR - 44)} y={16} fontSize="12" fontWeight="600" textAnchor="middle" fill="var(--mx-warning)">First low week</text></g> : null}
          {scale.ticks.map((t) => <g key={t}><line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--mx-border-strong)" : "var(--mx-chart-grid)"} /><text x={padL - 8} y={y(t) + 4} fontSize="11" textAnchor="end" fill="var(--mx-text-muted)">{compact(t)}</text></g>)}
          {weeks.map((w, i) => (
            <g key={w.from} opacity={at !== null && at !== i ? 0.45 : undefined}>
              {w.in.total ? <path data-layer="in" d={column(x(i) - barW - 1, y(0), y(w.in.total), barW)} fill={IN} /> : null}
              {w.out.total ? <path data-layer="out" d={column(x(i) + 1, y(0), y(w.out.total), barW)} fill={OUT} /> : null}
            </g>
          ))}
          {level === null ? null : <line data-layer="level" x1={padL} x2={W - padR} y1={y(level)} y2={y(level)} stroke="var(--mx-text-secondary)" strokeWidth="1.5" strokeDasharray="6 4" />}
          {at !== null ? <line x1={x(at)} x2={x(at)} y1={padT} y2={padT + plotH} stroke="var(--mx-text-muted)" strokeOpacity="0.5" /> : null}
          {hasBalance ? <g data-layer="balance">
            <path d={line} fill="none" stroke="var(--mx-card)" strokeWidth="6" strokeLinejoin="round" />
            <path data-testid="cash-balance-line" d={line} fill="none" stroke={BALANCE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            {weeks.map((w, i) => (known(w.closing) ? <circle key={w.from} cx={x(i)} cy={y(w.closing)} r={i === at || i === firstLow ? 5.5 : 4} fill={i === firstLow ? "var(--mx-warning)" : BALANCE} stroke="var(--mx-card)" strokeWidth="2" /> : null))}
          </g> : null}
          {weeks.map((w, i) => ((i % every === 0 && (i === 0 || n - 1 - i >= every * 0.75)) || i === n - 1 ? <text key={w.from} x={x(i)} y={H - 8} fontSize="11" textAnchor={i === n - 1 && n > 1 ? "end" : "middle"} dx={i === n - 1 && n > 1 ? slot / 2 : 0} fill="var(--mx-text-muted)">{day(w.from)}</text> : null))}
        </svg>
        <div role="status">
          {week ? <div className="mx-compare-tip mx-cash-tip" style={{ insetInlineStart: Math.max(0, Math.min(W - TIP, x(at!) > W / 2 ? x(at!) - TIP - 12 : x(at!) + 12)), inlineSize: Math.min(TIP, W) }}>
            <strong>{weekText(week)}</strong>
            <span><i style={{ background: IN }} />Money in <b>{said(week.in.total)}</b></span>
            <span><i style={{ background: OUT }} />Money out <b>{said(week.out.total)}</b></span>
            <span><i style={{ background: BALANCE }} />Cash at the end <b>{said(week.closing)}</b></span>
            {level === null ? null : <span>Low level <b>{cashAmount(level, currency)}</b></span>}
            {at === firstLow ? <span>First low week</span> : null}
          </div> : null}
        </div>
      </div>
    </div>
  );
}
