import type { ReactNode } from "react";
import { DeltaIndicator } from "./DeltaIndicator";
import { MiniSparkline } from "./MiniSparkline";

export function KpiCard({
  label,
  value,
  change,
  inverseChange = false,
  detail,
  secondary,
  sparkline,
  tone = "teal",
}: {
  label: string;
  value: ReactNode;
  change?: number | null;
  inverseChange?: boolean;
  detail?: ReactNode;
  secondary?: ReactNode;
  sparkline?: number[];
  tone?: "teal" | "blue" | "purple" | "amber" | "rose";
}) {
  return (
    <article className={`stride-kpi-card stride-kpi-card-${tone}`}>
      <div className="stride-kpi-card-head">
        <span>{label}</span>
        <i aria-hidden="true" />
      </div>
      <div className="stride-kpi-card-value-row">
        <strong>{value}</strong>
        {sparkline?.length ? <MiniSparkline values={sparkline} tone={tone} label={`${label} trend`} /> : null}
      </div>
      <div className="stride-kpi-card-footer">
        {change === undefined ? <span className="stride-kpi-muted">{detail ?? "Current period"}</span> : <DeltaIndicator value={change} inverse={inverseChange} />}
        {secondary ? <small>{secondary}</small> : detail && change !== undefined ? <small>{detail}</small> : null}
      </div>
    </article>
  );
}
