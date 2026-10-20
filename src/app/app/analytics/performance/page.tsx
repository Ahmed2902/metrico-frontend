import { AcquisitionPanel } from "@/modules/conversions/SignalQualityPanel";
import { ProviderNeutralAnalyticsScreen } from "@/modules/analytics/components/ProviderNeutralAnalyticsScreen";

export default function AnalyticsPage() {
  return (
    <>
      <ProviderNeutralAnalyticsScreen view="overview" />
      <AcquisitionPanel />
    </>
  );
}
