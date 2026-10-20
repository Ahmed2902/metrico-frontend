import { AdExposureDetailScreen } from "@/modules/ads/components/AdExposureDetailScreen";
import { WindsorReportsPanel } from "@/modules/ads/components/WindsorReportsPanel";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ adId: string }>;
  searchParams: Promise<{ source?: string }>;
}) {
  const [entity, query] = await Promise.all([params, searchParams]);
  return query.source === "windsor" ? (
    <WindsorReportsPanel level="ad" entityId={entity.adId} />
  ) : (
    <AdExposureDetailScreen adId={entity.adId} />
  );
}
