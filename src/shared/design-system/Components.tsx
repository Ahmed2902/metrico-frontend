import type { ReactNode } from "react";
import { PreviewDataBadge, Value } from "./ValueStates";
import type { ValueState } from "./value-state";

export function DsPageHeader({ title, description, actions, preview = false }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; preview?: boolean }) {
  return (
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
  );
}

export function Card({ title, actions, children, padded = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; padded?: boolean }) {
  return (
    <section className="mx-card">
      {title || actions ? (
        <div className="mx-card-header">
          {title ? <h2>{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      <div className={padded ? "mx-card-body" : undefined}>{children}</div>
    </section>
  );
}

export function KpiTile<T extends number | string = number>({ label, state, format, hint, delta }: { label: string; state: ValueState<T>; format?: (value: T) => string; hint?: ReactNode; delta?: { text: string; direction: "up" | "down" | "flat" } }) {
  return (
    <div className="mx-kpi">
      <span className="mx-kpi-label">{label}</span>
      <strong className="mx-kpi-value"><Value state={state} format={format} /></strong>
      {delta ? <span className="mx-kpi-delta" data-direction={delta.direction}>{delta.direction === "up" ? "▲ " : delta.direction === "down" ? "▼ " : "– "}{delta.text}</span> : null}
      {hint ? <span className="mx-kpi-hint">{hint}</span> : null}
    </div>
  );
}

export type Column<Row> = { key: string; header: string; align?: "start" | "end"; render: (row: Row) => ReactNode };

export function DataTable<Row>({ columns, rows, rowKey, caption, empty }: { columns: Column<Row>[]; rows: Row[]; rowKey: (row: Row) => string; caption: string; empty?: ReactNode }) {
  if (rows.length === 0 && empty) return <>{empty}</>;
  return (
    <div className="mx-table-wrap">
      <table className="mx-table">
        <caption className="mx-visually-hidden">{caption}</caption>
        <thead>
          <tr>{columns.map((c) => <th key={c.key} scope="col" data-align={c.align ?? "start"}>{c.header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>{columns.map((c) => <td key={c.key} data-align={c.align ?? "start"}>{c.render(row)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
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
