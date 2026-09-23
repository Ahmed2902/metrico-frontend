import { DataQualityScreen } from "@/modules/intelligence/components/DataQualityScreen";
import { GoogleAdsDataQualityPanel } from "@/modules/intelligence/components/GoogleAdsDataQualityPanel";

export default function DataQualityPage() {
  return (
    <>
      <DataQualityScreen />
      <div className="feature-page">
        <GoogleAdsDataQualityPanel />
      </div>
    </>
  );
}
