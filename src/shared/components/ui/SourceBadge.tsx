export type MetricSource =
  | "SHOPIFY"
  | "META"
  | "TIKTOK"
  | "GOOGLE"
  | "PROVIDER"
  | "STRIDE"
  | "MAPPED";

const sourceLabel: Record<MetricSource, string> = {
  SHOPIFY: "Shopify truth",
  META: "Meta attributed",
  TIKTOK: "TikTok attributed",
  GOOGLE: "Google attributed",
  PROVIDER: "Provider attributed",
  STRIDE: "Metrico derived",
  MAPPED: "Mapped data",
};

export function SourceBadge({ source, label }: { source: MetricSource; label?: string }) {
  return (
    <span
      className={`source-badge source-badge-${source.toLowerCase()}`}
      data-source={source}
    >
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
