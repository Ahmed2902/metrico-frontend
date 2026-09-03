import { V1ContractState } from "@/shared/components/v1/V1ContractState";

export default function InventoryIntelligenceSettingsPage() {
  return (
    <V1ContractState
      eyebrow="Settings · inventory intelligence"
      title="Inventory Intelligence"
      description="Inventory recommendations are opt-in. Merchants explicitly choose Disabled, Trusted, or Unreliable before stock quantities can influence V1 recommendations."
      endpoint="GET/PATCH /v1/stores/:storeId/intelligence/settings/inventory"
      source="Stride"
      nextHref="/app/inventory"
      nextLabel="Open diagnostic inventory"
    />
  );
}
