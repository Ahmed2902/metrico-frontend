import {
  redirectWorkspace,
  type WorkspaceSearch,
} from "@/shared/lib/workspace-redirect";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ collectionId: string }>;
  searchParams: WorkspaceSearch;
}) {
  const value = await params;
  return redirectWorkspace("/app/business", searchParams, { tab: "products", collectionId: value.collectionId, });
}
