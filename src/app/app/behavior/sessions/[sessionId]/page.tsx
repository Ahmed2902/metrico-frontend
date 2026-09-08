import { BillingFeatureGate } from "@/modules/billing/components/BillingFeatureGate";
import { SessionDetailScreen } from "@/modules/pixel/components/SessionDetailScreen";

export default async function StorefrontSessionDetailPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <BillingFeatureGate feature="DEEP_JOURNEYS"><SessionDetailScreen sessionId={sessionId} /></BillingFeatureGate>;
}
