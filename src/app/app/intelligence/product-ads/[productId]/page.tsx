import { ProductAdsDetailScreen } from "@/modules/analytics/components/ProductAdsDetailScreen";

export default async function ProductAdsDetailPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return <ProductAdsDetailScreen productId={productId} />;
}
