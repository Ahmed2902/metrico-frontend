import type { ReactNode } from "react";
import { useWidth } from "./useWidth";

const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
/** Every day from `from` to `to`, for the axis of a graph with no figures. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [], end = Date.parse(`${to}T00:00:00Z`);
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= end && out.length < 400; t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

/* A graph with nothing to draw keeps its place: the grid and the days are there, with the reason in the middle, never a 0. */
export function EmptyChart({ from, to, text, action, height = 220, testId }: { from?: string; to?: string; text: ReactNode; action?: ReactNode; height?: number; testId?: string }) {
  const [wrap, W] = useWidth<HTMLDivElement>(640);
  const padL = 16, padR = 16, padT = 10, padB = 26, days = from && to ? daysBetween(from, to) : [], n = days.length;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - padL - padR) / 74))));
  const x = (i: number) => (n === 1 ? W / 2 : padL + ((W - padL - padR) * i) / (n - 1));
  return (
    <div className="mx-emptychart" ref={wrap} data-testid={testId}>
      <svg viewBox={`0 0 ${W} ${height}`} width={W} height={height} aria-hidden="true" className="mx-compare-svg">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => { const y = padT + (1 - f) * (height - padT - padB); return <line key={f} x1={padL} x2={W - padR} y1={y} y2={y} stroke="var(--mx-chart-grid)" strokeDasharray={f === 0 ? undefined : "3 4"} />; })}
        {days.map((d, i) => ((i % every === 0 && (i === 0 || n - 1 - i >= every * 0.75)) || i === n - 1 ? <text key={d} x={x(i)} y={height - 8} fontSize="11" textAnchor={n === 1 ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fill="var(--mx-text-muted)">{short(d)}</text> : null))}
      </svg>
      <div className="mx-emptychart-text"><p>{text}</p>{action}</div>
    </div>
  );
}
