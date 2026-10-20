import { MetaEntityDetailScreen } from "@/modules/ads/components/MetaEntityDetailScreen";
import { MakeReportsPanel } from "@/modules/ads/components/MakeReportsPanel";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ campaignId: string }>;
  searchParams: Promise<{ source?: string }>;
}) {
  const [entity, query] = await Promise.all([params, searchParams]);
  return query.source === "make" || query.source === "windsor" ? (
    <MakeReportsPanel level="campaign" entityId={entity.campaignId} />
  ) : (
    <MetaEntityDetailScreen kind="campaign" entityId={entity.campaignId} />
  );
}
