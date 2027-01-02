import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "../Components";
import { UnknownValue } from "../ValueStates";
import { AreaPairChart, type PairPoint } from "./AreaPairChart";
import { LineIcon, type LineIconName } from "./LineIcon";

/* The one skeleton of the Finance pages: controls in a row, the key numbers, a picture, then the tables, the questions and the notes. */
export function ReportPage({ testId, busy, className = "", controls, actions, children }: { testId: string; busy?: boolean; className?: string; /** Month, view and filters. */ controls?: ReactNode; /** What can be done with the page, at the end of the same row. */ actions?: ReactNode; children: ReactNode }) {
  return <div className={`mx-stack ${className}`} data-testid={testId} aria-busy={busy}>{controls || actions ? <PageControls actions={actions}>{controls}</PageControls> : null}{children}</div>;
}
export const PageControls = ({ children, actions }: { children?: ReactNode; actions?: ReactNode }) => <div className="mx-controls"><div className="mx-controls-group">{children}</div>{actions ? <div className="mx-controls-group">{actions}</div> : null}</div>;

/** What a figure still waits for, said once: a plain line for each thing, with the link to where it is set. */
export type FixLine = { id: string; text: string; fix?: { label: string; href: string } | null };
export function FixBox({ id, title, items, links = true, testId }: { id: string; title: string; items: FixLine[]; links?: boolean; testId?: string }) {
  if (items.length === 0) return null;
  return (
    <section className="mx-fix" aria-labelledby={id} data-testid={testId}>
      <h3 id={id}>{title}</h3>
      <ul>{items.map((m) => <li key={m.id}>{m.text} {links && m.fix ? <Link className="mx-card-link" href={m.fix.href}>{m.fix.label}</Link> : null}</li>)}</ul>
    </section>
  );
}

/** The key numbers of a page, in the grid of Money in and out. */
export const KpiRow = ({ label = "Key numbers", testId, children }: { label?: string; testId?: string; children: ReactNode }) => <section aria-label={label} className="mx-kpis" data-testid={testId}>{children}</section>;

/** A key number that arrives as words: "EGP 1,200", "At least EGP 90" or "Unknown". It looks like a MetricCard, and says why under it. */
export function FigureCard({ id, icon, label, value, below = false, change, notes = [] }: { id?: string; icon: LineIconName; label: string; value: string; /** Under zero. */ below?: boolean; change?: { text: string; tone: "good" | "bad" | "flat" } | null; notes?: ReactNode[] }) {
  return (
    <div className="mx-metric" data-testid={id} data-unknown={value === "Unknown" || undefined}>
      <span className="mx-metric-icon" aria-hidden="true"><LineIcon name={icon} /></span>
      <span className="mx-metric-head"><span className="mx-metric-label">{label}</span></span>
      <span className="mx-metric-line"><strong className="mx-metric-value" data-below={below ? "" : undefined}>{value === "Unknown" ? <UnknownValue /> : value}</strong>{change ? <span className="mx-change" data-tone={change.tone}>{change.text}</span> : null}</span>
      {notes.filter(Boolean).map((n, i) => <span key={i} className="mx-metric-sub">{n}</span>)}
    </div>
  );
}

/** Rows that open or hold a form, drawn as the tables are: a white sheet under the card's title, with a header line. */
export function RowSheet({ head, cols, variant, children, ...rest }: { variant?: "costs"; /** Column names. The last one stands at the end of its row. */ head: string[]; cols?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`mx-rows${variant ? ` mx-rows-${variant}` : ""}`} {...rest} style={cols ? ({ "--mx-cols": cols } as React.CSSProperties) : undefined}><div className="mx-rows-head mx-cells" aria-hidden="true">{head.map((h) => <span key={h}>{h}</span>)}</div>{children}</div>;
}

/** What a reader should know about the figures of a page, in one place at its end. */
export const PageNotes = ({ testId, children }: { testId?: string; children: ReactNode }) => <Card title="Good to know"><div className="mx-notes" data-testid={testId}>{children}</div></Card>;

/** Two amounts of the same months, as the server sent them, with their names under the picture. A month that is not fully known is drawn with its known part when the server sends it, else it is a gap. */
export function MonthPairCard({ title, testId, points, labelA, labelB, colorB = "var(--mx-chart-2)", format }: { title: string; testId: string; points: PairPoint[]; labelA: string; labelB: string; colorB?: string; format: (n: number) => string }) {
  const known = (key: "a" | "b") => points.filter((p) => p[key] !== null).length, a = known("a"), b = known("b");
  if (points.length === 0) return null;
  const side = (label: string, n: number, color: string) => (n ? <span><span className="mx-swatch" style={{ background: color }} aria-hidden="true" /> {label}</span> : null);
  const missing = [a ? null : labelA, b ? null : labelB].filter(Boolean);
  return (
    <Card title={title} money>
      <div className="mx-chart-keys" data-testid={testId}>
        <AreaPairChart lowerBound={false} points={points} labelA={labelA} labelB={labelB} colorB={colorB} format={format} ariaLabel={`${labelA} and ${labelB}, by month`} />
        <p className="mx-note">{side(labelA, a, "var(--mx-chart-1)")}{side(labelB, b, colorB)}{missing.length ? <span>{missing.join(" and ")} is not fully known in any of these months.</span> : points.some((p) => p.atLeast?.a || p.atLeast?.b) ? <span>Some months are not fully known. Only the known part is drawn.</span> : a < points.length || b < points.length ? <span>A month that is not fully known is left out of its line.</span> : null}</p>
      </div>
    </Card>
  );
}
