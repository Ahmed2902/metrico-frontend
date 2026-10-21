import { MetaEntityDetailScreen } from "@/modules/ads/components/MetaEntityDetailScreen";
export default async function Page({params}: {params: Promise<{campaignId: string}>}) { const entity = await params; return <MetaEntityDetailScreen kind="campaign" entityId={entity.campaignId} />; }
