import { MetaEntityDetailScreen } from "@/modules/ads/components/MetaEntityDetailScreen";
export default async function Page({params}: {params: Promise<{adSetId: string}>}) { const entity = await params; return <MetaEntityDetailScreen kind="adset" entityId={entity.adSetId} />; }
