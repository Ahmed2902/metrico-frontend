import { BillingFeatureGate } from "@/modules/billing/components/BillingFeatureGate";
import { VisitorJourneyScreen } from "@/modules/pixel/components/VisitorJourneyScreen";

export default async function PseudonymousVisitorJourneyPage({
  params,
}: {
  params: Promise<{ anonymousVisitorId: string }>;
}) {
  const { anonymousVisitorId } = await params;
  return <BillingFeatureGate feature="VISITOR_JOURNEYS"><VisitorJourneyScreen anonymousVisitorId={anonymousVisitorId} /></BillingFeatureGate>;
}
