import {
  redirectWorkspace,
  type WorkspaceSearch,
} from "@/shared/lib/workspace-redirect";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>;
  searchParams: WorkspaceSearch;
}) {
  const { orderId: raw } = await params;
  // Next can hand back the still-encoded segment (an order number is written #1050).
  let orderId = raw;
  try { orderId = decodeURIComponent(raw); } catch { /* keep the raw value */ }
  return redirectWorkspace("/app/orders", searchParams, { orderId });
}
