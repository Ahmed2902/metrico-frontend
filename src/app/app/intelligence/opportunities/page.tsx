import { V1ContractState } from "@/shared/components/v1/V1ContractState";

export default function OpportunitiesPage() {
  return (
    <V1ContractState
      eyebrow="Intelligence · opportunities"
      title="Opportunities"
      description="Observed commerce strengths, underexposed products and historically efficient paid entities will appear here only when the evidence and mapping quality clear deterministic V1 rules."
      endpoint="GET /v1/stores/:storeId/intelligence/feed?type=OPPORTUNITY"
      source="Stride"
      nextHref="/app/intelligence/product-ads"
      nextLabel="Open Product × Ads"
    />
  );
}
