// Metric meaning belongs in its label, rather than repeated provenance badges.
export type MetricSource =
  "SHOPIFY" | "META" | "TIKTOK" | "GOOGLE" | "PROVIDER" | "STRIDE" | "MAPPED";
export function SourceBadge(_props: { source: MetricSource; label?: string }) {
  void _props;
  return null;
}
export function SourceLegend() {
  return null;
}
