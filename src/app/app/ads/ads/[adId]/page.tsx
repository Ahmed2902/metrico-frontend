import { AdExposureDetailScreen } from "@/modules/ads/components/AdExposureDetailScreen";
import { MakeReportsPanel } from "@/modules/ads/components/MakeReportsPanel";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ adId: string }>;
  searchParams: Promise<{ source?: string }>;
}) {
  const [entity, query] = await Promise.all([params, searchParams]);
  return query.source === "make" || query.source === "windsor" ? (
    <MakeReportsPanel level="ad" entityId={entity.adId} />
  ) : (
    <AdExposureDetailScreen adId={entity.adId} />
  );
}
