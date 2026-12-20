import {
  redirectWorkspace,
  type WorkspaceSearch,
} from "@/shared/lib/workspace-redirect";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ productId: string }>;
  searchParams: WorkspaceSearch;
}) {
  const { productId } = await params;
  return redirectWorkspace("/app/business", searchParams, { tab: "products", productId });
}
