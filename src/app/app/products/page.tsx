import { redirectWorkspace, type WorkspaceSearch } from "@/shared/lib/workspace-redirect";

/** Products lives under Business. An old link to /app/products lands on Business > Products, keeping the view and any product that was open. */
export default function ProductsPage({ searchParams }: { searchParams: WorkspaceSearch }) {
  return redirectWorkspace("/app/business", searchParams, { tab: "products" });
}
