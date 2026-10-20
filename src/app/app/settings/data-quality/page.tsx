import { DataQualityScreen } from "@/modules/intelligence/components/DataQualityScreen";

// The unified #130 audit is the single data-quality surface; provider-specific limitations come from the backend contract.
export default function DataQualityPage() {
  return <DataQualityScreen />;
}
