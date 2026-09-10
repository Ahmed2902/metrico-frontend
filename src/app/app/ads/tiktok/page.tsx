import { notFound } from "next/navigation";
import { TikTokAdsMonitorScreen } from "@/modules/ads/components/TikTokAdsMonitorScreen";
import { launchFeatures } from "@/shared/config/features";

export default function TikTokAdsMonitorPage() {
  if (!launchFeatures.tiktok) notFound();
  return <TikTokAdsMonitorScreen />;
}
