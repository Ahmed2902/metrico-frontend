import type { ReactNode } from "react";

export function ChartCard({
  eyebrow,
  title,
  description,
  action,
  legend,
  children,
  className = "",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  legend?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`stride-chart-card ${className}`.trim()}>
      <header className="stride-chart-card-head">
        <div>
          {eyebrow ? <span>{eyebrow}</span> : null}
          <h2>{title}</h2>
          {description ? <p>{description}</p> : null}
        </div>
        {action ? <div className="stride-chart-card-action">{action}</div> : null}
      </header>
      {legend ? <div className="stride-chart-legend">{legend}</div> : null}
      <div className="stride-chart-card-body">{children}</div>
    </section>
  );
}

export function ChartLegendItem({ tone, label }: { tone: "teal" | "blue" | "purple" | "amber" | "rose" | "slate"; label: string }) {
  return <span className={`stride-chart-legend-item stride-chart-legend-${tone}`}><i />{label}</span>;
}
