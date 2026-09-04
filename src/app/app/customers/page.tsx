import { V1ContractState } from "@/shared/components/v1/V1ContractState";

export default function CustomersPage() {
  return (
    <V1ContractState
      eyebrow="Commerce · customers"
      title="Customer history"
      description="New vs returning commerce, AOV and repeat-order evidence will appear here only when backend history coverage is sufficient."
      endpoint="GET /v1/stores/:storeId/analytics/customers"
      source="Shopify"
      nextHref="/app/orders"
      nextLabel="Open current order history"
    />
  );
}
