import { AdExposureDetailScreen } from "@/modules/ads/components/AdExposureDetailScreen";

export default async function AdExposureDetailPage({
  params,
}: {
  params: Promise<{ adId: string }>;
}) {
  const { adId } = await params;
  return <AdExposureDetailScreen adId={adId} />;
}
