import { CommerceWorkspace } from "@/modules/commerce/CommerceWorkspace";
export default async function Page({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  return <CommerceWorkspace view="products" productId={productId} />;
}
