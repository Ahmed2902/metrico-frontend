import { MetaEntityDetailScreen } from "@/modules/ads/components/MetaEntityDetailScreen";
import { MakeReportsPanel } from "@/modules/ads/components/MakeReportsPanel";
export default async function Page({ params, searchParams }: { params: Promise<{ adSetId: string }>; searchParams: Promise<{ source?: string }> }) {
  const [entity, query] = await Promise.all([params, searchParams]);
  return query.source === "make" ? <MakeReportsPanel level="adset" entityId={entity.adSetId} /> : <MetaEntityDetailScreen kind="adset" entityId={entity.adSetId} />;
}
