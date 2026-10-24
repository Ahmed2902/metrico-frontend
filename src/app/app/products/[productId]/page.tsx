import { ProductDetailScreen } from "@/modules/products/components/ProductDetailScreen";
export default async function Page({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return <ProductDetailScreen productId={productId} />;
}
