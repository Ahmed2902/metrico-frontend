import { VisitorJourneyScreen } from "@/modules/pixel/components/VisitorJourneyScreen";

export default async function PseudonymousVisitorJourneyPage({
  params,
}: {
  params: Promise<{ anonymousVisitorId: string }>;
}) {
  const { anonymousVisitorId } = await params;
  return <VisitorJourneyScreen anonymousVisitorId={anonymousVisitorId} />;
}
