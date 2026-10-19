import { MakeMetaWorkspace } from "@/modules/commerce/MakeMetaWorkspace";
export default async function Page({
  params,
}: {
  params: Promise<{ adSetId: string }>;
}) {
  const { adSetId } = await params;
  return <MakeMetaWorkspace level="adset" entityId={adSetId} />;
}
