import { CollectionDetailScreen } from "@/modules/analytics/components/CollectionDetailScreen";

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ collectionId: string }>;
}) {
  const { collectionId } = await params;
  return <CollectionDetailScreen collectionId={collectionId} />;
}
