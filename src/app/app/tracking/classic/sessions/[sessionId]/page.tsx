import { SessionDetailScreen } from "@/modules/pixel/components/SessionDetailScreen";

export default async function StorefrontSessionDetailPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <SessionDetailScreen sessionId={sessionId} />;
}
