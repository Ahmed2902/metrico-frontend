import { MakeMetaWorkspace } from "@/modules/commerce/MakeMetaWorkspace";
export default async function Page({
  params,
}: {
  params: Promise<{ adId: string }>;
}) {
  const { adId } = await params;
  return <MakeMetaWorkspace level="ad" entityId={adId} />;
}
