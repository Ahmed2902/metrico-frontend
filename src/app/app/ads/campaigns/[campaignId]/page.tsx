import { MetaEntityDetailScreen } from "@/modules/ads/components/MetaEntityDetailScreen";
import { WindsorReportsPanel } from "@/modules/ads/components/WindsorReportsPanel";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ campaignId: string }>;
  searchParams: Promise<{ source?: string }>;
}) {
  const [entity, query] = await Promise.all([params, searchParams]);
  return query.source === "windsor" ? (
    <WindsorReportsPanel level="campaign" entityId={entity.campaignId} />
  ) : (
    <MetaEntityDetailScreen kind="campaign" entityId={entity.campaignId} />
  );
}
