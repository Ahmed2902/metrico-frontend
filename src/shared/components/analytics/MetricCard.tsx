import type { ReactNode } from "react";
import { Delta } from "./Delta";
import { Sparkline } from "./Sparkline";

export type MetricTone = "neutral" | "commerce" | "paid" | "profit" | "warning" | "danger" | "info";

export function MetricCard({
  label,
  value,
  change,
  inverseChange = false,
  detail,
  tone = "neutral",
  points,
  footer,
  className = "",
}: {
  label: string;
  value: ReactNode;
  change?: number | null;
  inverseChange?: boolean;
  detail?: ReactNode;
  tone?: MetricTone;
  points?: number[];
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <article className={`v3-metric-card v3-tone-${tone} ${className}`.trim()}>
      <div className="v3-metric-card-top">
        <span className="v3-metric-label">{label}</span>
        <i className="v3-metric-dot" aria-hidden="true" />
      </div>
      <div className="v3-metric-card-main">
        <div>
          <strong className="v3-metric-value">{value}</strong>
          {change !== undefined ? <Delta value={change} inverse={inverseChange} /> : detail ? <span className="v3-metric-detail">{detail}</span> : null}
        </div>
        {points?.length ? <Sparkline points={points} label={`${label} trend`} /> : null}
      </div>
      {change !== undefined && detail ? <span className="v3-metric-detail">{detail}</span> : null}
      {footer ? <div className="v3-metric-footer">{footer}</div> : null}
    </article>
  );
}
