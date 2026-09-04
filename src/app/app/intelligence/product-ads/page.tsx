import { V1ContractState } from "@/shared/components/v1/V1ContractState";

export default function ProductAdsPage() {
  return (
    <V1ContractState
      eyebrow="Intelligence · flagship"
      title="Product × Ads"
      description="This becomes the V1 cross-channel matrix: Shopify revenue/economics beside mapped Meta spend/value, explicit mapping confidence, optional inventory state and recommendation status."
      endpoint="GET /v1/stores/:storeId/analytics/product-ads"
      source="Shopify + Meta"
      nextHref="/app/products"
      nextLabel="Open current products"
    />
  );
}
