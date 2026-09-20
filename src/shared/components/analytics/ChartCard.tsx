import type { ReactNode } from "react";

export function ChartCard({
  eyebrow,
  title,
  description,
  action,
  children,
  className = "",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`v3-chart-card ${className}`.trim()}>
      <header className="v3-chart-head">
        <div>
          {eyebrow ? <span>{eyebrow}</span> : null}
          <h2>{title}</h2>
          {description ? <p>{description}</p> : null}
        </div>
        {action ? <div className="v3-chart-action">{action}</div> : null}
      </header>
      <div className="v3-chart-body">{children}</div>
    </section>
  );
}
