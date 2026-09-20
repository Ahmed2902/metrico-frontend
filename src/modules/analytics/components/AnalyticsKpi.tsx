import { DeltaIndicator } from "@/shared/components/analytics/DeltaIndicator";
import { SourceBadge, type MetricSource } from "@/shared/components/ui/SourceBadge";

export function AnalyticsKpi({
  label,
  value,
  detail,
  source,
  sourceLabel,
  change,
  changeLabel = "vs comparison",
  inverseChange = false,
}: {
  label: string;
  value: string;
  detail?: string;
  source?: MetricSource;
  sourceLabel?: string;
  change?: number | null;
  changeLabel?: string;
  inverseChange?: boolean;
}) {
  return (
    <article className="v1-kpi stride-analytics-kpi">
      <div className="v1-kpi-head"><span>{label}</span>{source ? <SourceBadge source={source} label={sourceLabel} /> : null}</div>
      <strong>{value}</strong>
      {change !== undefined ? <DeltaIndicator value={change} inverse={inverseChange} label={changeLabel} /> : null}
      {detail ? <small>{detail}</small> : null}
    </article>
  );
}
