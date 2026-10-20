import { MetaEntityDetailScreen } from "@/modules/ads/components/MetaEntityDetailScreen";

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  return <MetaEntityDetailScreen kind="campaign" entityId={campaignId} />;
}
