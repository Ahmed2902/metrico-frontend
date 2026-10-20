import { CreativeRetentionDetailScreen } from "@/modules/ads/components/CreativeRetentionDetailScreen";

export default async function CreativeRetentionDetailPage({
  params,
}: {
  params: Promise<{ creativeId: string }>;
}) {
  const { creativeId } = await params;
  return <CreativeRetentionDetailScreen creativeId={creativeId} />;
}
