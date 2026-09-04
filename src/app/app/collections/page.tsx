import { V1ContractState } from "@/shared/components/v1/V1ContractState";

export default function CollectionsPage() {
  return (
    <V1ContractState
      eyebrow="Commerce · collections"
      title="Collection intelligence"
      description="Collection revenue, units, refunds, contribution coverage and safely rolled-up paid exposure will live here once Shopify collection ingestion lands."
      endpoint="GET /v1/stores/:storeId/analytics/collections"
      source="Shopify + Meta"
      nextHref="/app/products"
      nextLabel="Open products"
    />
  );
}
