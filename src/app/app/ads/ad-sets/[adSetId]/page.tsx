import { MetaEntityDetailScreen } from "@/modules/ads/components/MetaEntityDetailScreen";

export default async function AdSetDetailPage({
  params,
}: {
  params: Promise<{ adSetId: string }>;
}) {
  const { adSetId } = await params;
  return <MetaEntityDetailScreen kind="adset" entityId={adSetId} />;
}
