import type { ReactNode } from "react";

export function MetricCard({
  label,
  value,
  detail,
  tone = "default",
  className = "",
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  tone?: "default" | "good" | "warn" | "danger" | "info" | "gold";
  className?: string;
}) {
  return (
    <article className={`metric-card metric-card-${tone} ${className}`.trim()}>
      <span className="metric-card-label">{label}</span>
      <strong className="metric-card-value">{value}</strong>
      {detail ? <small className="metric-card-detail">{detail}</small> : null}
    </article>
  );
}
