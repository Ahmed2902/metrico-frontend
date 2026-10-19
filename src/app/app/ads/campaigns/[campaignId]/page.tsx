import { MakeMetaWorkspace } from "@/modules/commerce/MakeMetaWorkspace";
export default async function Page({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  return <MakeMetaWorkspace level="campaign" entityId={campaignId} />;
}
