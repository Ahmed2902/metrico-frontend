import { V1ContractState } from "@/shared/components/v1/V1ContractState";

export default function DataQualityPage() {
  return (
    <V1ContractState
      eyebrow="Settings · data quality"
      title="Data Quality"
      description="History coverage, sync freshness, cost coverage, mapping confidence, inventory trust and customer evidence become first-class blockers here instead of being hidden in footnotes."
      endpoint="GET /v1/stores/:storeId/intelligence/data-quality"
      source="Stride"
      nextHref="/app/integrations"
      nextLabel="Open integrations"
    />
  );
}
