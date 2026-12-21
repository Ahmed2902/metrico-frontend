import { Sparkline } from "./Visuals";
import { HideInEmbed } from "./embed";
import Link from "next/link";
import { useId, useSyncExternalStore, type ReactNode } from "react";
import { PreviewDataBadge, Value } from "./ValueStates";
import { describeValue, type ValueState } from "./value-state";
import { RestrictedState, RestrictedValue } from "./Restricted";
import { RESTRICTED_TEXT, isMoneyLabel, moneyAllowed } from "@/shared/lib/money-access";

export function DsPageHeader({ title, description, actions, preview = false }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; preview?: boolean }) {
  return (
    <HideInEmbed>
    <header className="mx-page-header">
      <div className="mx-page-header-copy">
        <div className="mx-page-title-row">
          <h1>{title}</h1>
          {preview ? <PreviewDataBadge /> : null}
        </div>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="mx-page-header-actions">{actions}</div> : null}
    </header>
    </HideInEmbed>
  );
}

export function Card({ title, actions, children, padded = true, money = false }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; padded?: boolean; /** The card is about money (revenue, cost, profit, spend, value): roles that may not see money get a "Not available for your role" state instead. */ money?: boolean }) {
  const hidden = money && !moneyAllowed();
  return (
    <section className="mx-card">
      {title || actions ? (
        <div className="mx-card-header">
          {title ? <h2>{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      {hidden ? <div className="mx-card-body"><RestrictedState title={typeof title === "string" ? title : "This section"} /></div> : <div className={padded ? "mx-card-body" : undefined}>{children}</div>}
    </section>
  );
}

export function KpiTile<T extends number | string = number>({ label, state, format, hint, delta, href, spark, sparkColor }: { label: string; /** Daily values behind the number; drawn as a small trend line. */ spark?: number[]; sparkColor?: string; state: ValueState<T>; format?: (value: T) => string; hint?: ReactNode; delta?: { text: string; direction: "up" | "down" | "flat"; /** Neither direction is good or bad (for example ad spend). */ neutral?: boolean }; href?: string }) {
  // A money figure the role may not see: the label and a plain state, with no trend, change or hint that would give the number away.
  if (describeValue(state, format).text === RESTRICTED_TEXT || (!moneyAllowed() && isMoneyLabel(label))) return <div className="mx-kpi" data-restricted="true"><span className="mx-kpi-label">{label}</span><strong className="mx-kpi-value"><RestrictedValue /></strong></div>;
  const body = (
    <>
      <span className="mx-kpi-label">{label}</span>
      <strong className="mx-kpi-value"><Value state={state} format={format} /></strong>
      {delta ? <span className="mx-kpi-delta" data-direction={delta.neutral ? "neutral" : delta.direction}>{delta.direction === "up" ? "▲ " : delta.direction === "down" ? "▼ " : "– "}{delta.text}</span> : null}
      {hint ? <span className="mx-kpi-hint">{hint}</span> : null}
      {spark && spark.length > 1 && "value" in state && typeof state.value === "number" ? <span className="mx-kpi-spark"><Sparkline values={spark} color={sparkColor} /></span> : null}
    </>
  );
  // A tile that links must not nest the "Connect a courier" link, so linked tiles wrap the card and the prompt stays plain text.
  return href && state.kind !== "connect-courier"
    ? <Link className="mx-kpi mx-kpi-link" href={href}>{body}</Link>
    : <div className="mx-kpi">{body}</div>;
}

export type Column<Row> = { key: string; header: string; align?: "start" | "end"; render: (row: Row) => ReactNode };

/* Row density is one choice for every table, kept on this device. */
const DENSITY_KEY = "metrico:table-density";
type Density = "comfortable" | "compact";
const densityListeners = new Set<() => void>();
const readDensity = (): Density => { try { return window.localStorage.getItem(DENSITY_KEY) === "compact" ? "compact" : "comfortable"; } catch { return "comfortable"; } };
const subscribeDensity = (cb: () => void) => { densityListeners.add(cb); window.addEventListener("storage", cb); return () => { densityListeners.delete(cb); window.removeEventListener("storage", cb); }; };
const setDensity = (d: Density) => { try { window.localStorage.setItem(DENSITY_KEY, d); } catch { /* the choice just is not remembered */ } densityListeners.forEach((f) => f()); };
const LONG_TABLE = 14, DENSITY_AT = 8;

export function DataTable<Row>({ columns, rows, rowKey, caption, empty }: { columns: Column<Row>[]; rows: Row[]; rowKey: (row: Row) => string; caption: string; empty?: ReactNode }) {
  const density = useSyncExternalStore(subscribeDensity, readDensity, () => "comfortable" as Density);
  if (rows.length === 0 && empty) return <>{empty}</>;
  // A role that may not see money gets the plain state in every money column, whatever the server sent (a null is not shown as Unknown or 0).
  const hideMoney = !moneyAllowed();
  return (
    <>
      {rows.length >= DENSITY_AT ? (
        <div className="mx-table-tools">
          <button type="button" className="mx-table-density" aria-pressed={density === "compact"} onClick={() => setDensity(density === "compact" ? "comfortable" : "compact")}>{density === "compact" ? "Compact rows" : "Comfortable rows"}</button>
        </div>
      ) : null}
      {/* A long table scrolls inside its card with the column names kept in view; a wide one shows a soft edge where it continues. */}
      <div className="mx-table-wrap" data-density={density} data-long={rows.length > LONG_TABLE || undefined} tabIndex={rows.length > LONG_TABLE ? 0 : undefined} role={rows.length > LONG_TABLE ? "region" : undefined} aria-label={rows.length > LONG_TABLE ? `${caption}, scrollable` : undefined}>
        <table className="mx-table">
          <caption className="mx-visually-hidden">{caption}</caption>
          <thead>
            <tr>{columns.map((c) => <th key={c.key} scope="col" data-align={c.align ?? "start"}>{c.header}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={rowKey(row)}>{columns.map((c) => <td key={c.key} data-align={c.align ?? "start"}>{hideMoney && isMoneyLabel(c.header) ? <RestrictedValue /> : c.render(row)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-empty">
      <strong>{title}</strong>
      {description ? <p>{description}</p> : null}
      {action}
    </div>
  );
}

export function FilterBar({ children, label = "Filters" }: { children: ReactNode; label?: string }) {
  return <div className="mx-filter-bar" role="group" aria-label={label}>{children}</div>;
}

export function Button({ variant = "secondary", children, ...rest }: { variant?: "primary" | "secondary" | "ghost" } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...rest} className={`mx-button mx-button-${variant}`}>{children}</button>;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "success" | "warning" | "danger" | "info"; children: ReactNode }) {
  return <span className={`mx-badge mx-badge-${tone}`}>{children}</span>;
}

/** Chart wrapper: title, text summary for screen readers, legend slot, never colour-only meaning. */
export function ChartFrame({ title, summary, legend, children }: { title: string; summary: string; legend?: ReactNode; children: ReactNode }) {
  return (
    <figure className="mx-chart" aria-label={title}>
      <figcaption>
        <strong>{title}</strong>
        {legend ? <span className="mx-chart-legend">{legend}</span> : null}
      </figcaption>
      <div className="mx-chart-plot" role="img" aria-label={summary}>{children}</div>
      <p className="mx-visually-hidden">{summary}</p>
    </figure>
  );
}

export type LineSeries = { name: string; color: string; dash?: string; values: number[]; /** Soft fill under the line. */ fill?: boolean };

/** Multi-series line chart in plain SVG. Series differ by dash as well as colour; a text summary is attached for screen readers. */
export function LineChart({ labels, series, format, height = 240 }: { labels: string[]; series: LineSeries[]; format: (value: number) => string; height?: number }) {
  const uid = useId().replace(/:/g, "");
  const width = 640;
  const pad = { top: 12, right: 12, bottom: 24, left: 52 };
  const all = series.flatMap((s) => s.values);
  const min = Math.min(0, ...all);
  const max = Math.max(1, ...all);
  const x = (i: number) => pad.left + (labels.length <= 1 ? 0 : (i / (labels.length - 1)) * (width - pad.left - pad.right));
  const y = (v: number) => pad.top + (1 - (v - min) / (max - min || 1)) * (height - pad.top - pad.bottom);
  const ticks = [min, min + (max - min) / 2, max];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" aria-hidden="true" className="mx-linechart">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--mx-chart-grid)" vectorEffect="non-scaling-stroke" />
          <text x={pad.left - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--mx-text-muted)">{format(t)}</text>
        </g>
      ))}
      {labels.length ? <text x={pad.left} y={height - 6} fontSize="11" fill="var(--mx-text-muted)">{labels[0]}</text> : null}
      {labels.length > 1 ? <text x={width - pad.right} y={height - 6} textAnchor="end" fontSize="11" fill="var(--mx-text-muted)">{labels[labels.length - 1]}</text> : null}
      <defs>
        {series.filter((s) => s.fill).map((s, i) => (
          <linearGradient key={s.name} id={`lc-${uid}-${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.color} stopOpacity=".24" /><stop offset="1" stopColor={s.color} stopOpacity="0" /></linearGradient>
        ))}
      </defs>
      {series.filter((s) => s.fill).map((s, i) => (
        <polygon key={`f-${s.name}`} fill={`url(#lc-${uid}-${i})`} points={`${x(0)},${y(Math.max(min, 0))} ${s.values.map((v, j) => `${x(j)},${y(v)}`).join(" ")} ${x(s.values.length - 1)},${y(Math.max(min, 0))}`} />
      ))}
      {series.map((s) => (
        <polyline key={s.name} fill="none" stroke={s.color} strokeWidth="2.25" strokeDasharray={s.dash} strokeLinejoin="round" vectorEffect="non-scaling-stroke" points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
      ))}
    </svg>
  );
}

export function ChartLegend({ series }: { series: LineSeries[] }) {
  return (
    <>
      {series.map((s) => (
        <span key={s.name}>
          <svg width="22" height="8" aria-hidden="true" style={{ marginInlineEnd: 6 }}><line x1="0" x2="22" y1="4" y2="4" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dash} /></svg>
          {s.name}
        </span>
      ))}
    </>
  );
}
