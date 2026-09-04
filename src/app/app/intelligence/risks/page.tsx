import { V1ContractState } from "@/shared/components/v1/V1ContractState";

export default function RisksPage() {
  return (
    <V1ContractState
      eyebrow="Intelligence · risks"
      title="Risks"
      description="Campaign efficiency deterioration, fatigue symptoms, mapping problems, economics blockers and trusted-inventory conflicts will be shown as observed evidence—not predictions."
      endpoint="GET /v1/stores/:storeId/intelligence/feed?type=RISK"
      source="Stride"
      nextHref="/app/ads/campaigns"
      nextLabel="Inspect Meta campaigns"
    />
  );
}
