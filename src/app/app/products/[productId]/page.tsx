import { CommerceAnalysisPanel } from "@/modules/analytics/components/CommerceAnalysisPanel";
import { ProductDetailScreen } from "@/modules/products/components/ProductDetailScreen";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return <><ProductDetailScreen productId={productId} /><CommerceAnalysisPanel view="products" productId={productId} embedded /></>;
}
