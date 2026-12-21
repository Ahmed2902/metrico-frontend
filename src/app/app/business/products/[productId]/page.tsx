import { ProductPageScreen } from "@/modules/products/components/ProductPageScreen";

export const metadata = { title: "Product" };

export default async function Page({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  return <ProductPageScreen productId={productId} />;
}
