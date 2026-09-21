import { Delta } from "@/shared/components/analytics/Delta";
import { SourceBadge, type MetricSource } from "@/shared/components/ui/SourceBadge";

export function AnalyticsKpi({
  label,
  value,
  detail,
  source,
  sourceLabel,
  change,
  changeLabel = "vs previous period",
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
    <article className={`v1-kpi v3-legacy-kpi ${sourceTone(source)}`}>
      <div className="v1-kpi-head"><span>{label}</span>{source ? <SourceBadge source={source} label={sourceLabel} /> : null}</div>
      <strong>{value}</strong>
      {change !== undefined ? <Delta value={change} label={changeLabel} inverse={inverseChange} /> : null}
      {detail ? <small>{detail}</small> : null}
    </article>
  );
}

function sourceTone(source?: MetricSource) {
  if (source === "META") return "v3-tone-paid";
  if (source === "SHOPIFY") return "v3-tone-commerce";
  if (source === "MAPPED") return "v3-tone-profit";
  return "v3-tone-info";
}
