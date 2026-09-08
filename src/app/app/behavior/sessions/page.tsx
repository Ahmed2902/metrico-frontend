import { BillingFeatureGate } from "@/modules/billing/components/BillingFeatureGate";
import { SessionsScreen } from "@/modules/pixel/components/SessionsScreen";

export default function StorefrontSessionsPage() {
  return <BillingFeatureGate feature="DEEP_JOURNEYS"><SessionsScreen /></BillingFeatureGate>;
}
