import { SourceBadge, type MetricSource } from "@/shared/components/ui/SourceBadge";
import { formatChange } from "../analytics.formatters";

export function AnalyticsKpi({
  label,
  value,
  detail,
  source,
  sourceLabel,
  change,
  changeLabel = "vs comparison",
}: {
  label: string;
  value: string;
  detail?: string;
  source?: MetricSource;
  sourceLabel?: string;
  change?: number | null;
  changeLabel?: string;
}) {
  return (
    <article className="v1-kpi">
      <div className="v1-kpi-head"><span>{label}</span>{source ? <SourceBadge source={source} label={sourceLabel} /> : null}</div>
      <strong>{value}</strong>
      <small>{change !== undefined ? `${formatChange(change)} ${changeLabel}` : detail ?? ""}</small>
      {change !== undefined && detail ? <small>{detail}</small> : null}
    </article>
  );
}
