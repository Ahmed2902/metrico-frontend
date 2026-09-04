import { V1ContractState } from "@/shared/components/v1/V1ContractState";

export default function IntelligenceFeedPage() {
  return (
    <V1ContractState
      eyebrow="Intelligence · feed"
      title="Decision feed"
      description="Critical, high, medium and low deterministic risks, opportunities and data-quality findings will be ranked here with explicit evidence and suggested investigation."
      endpoint="GET /v1/stores/:storeId/intelligence/feed"
      source="Stride"
      nextHref="/app/recommendations"
      nextLabel="Open current recommendation preview"
    />
  );
}
