export type MetricSource = "SHOPIFY" | "META" | "PROVIDER" | "STRIDE" | "MAPPED";

const sourceLabel: Record<MetricSource, string> = {
  SHOPIFY: "Shopify truth",
  META: "Meta attributed",
  PROVIDER: "Provider attributed",
  STRIDE: "Stride derived",
  MAPPED: "Mapped evidence",
};

export function SourceBadge({ source, label }: { source: MetricSource; label?: string }) {
  return (
    <span className={`source-badge source-badge-${source.toLowerCase()}`}>
      <i aria-hidden="true" />
      {label ?? sourceLabel[source]}
    </span>
  );
}

export function SourceLegend() {
  return (
    <div className="source-legend" aria-label="Metric source legend">
      <SourceBadge source="SHOPIFY" />
      <SourceBadge source="PROVIDER" />
      <SourceBadge source="STRIDE" />
      <SourceBadge source="MAPPED" />
    </div>
  );
}
