import { MerchantAdDetail } from "@/modules/ads/components/MerchantAdDetail";
export default async function Page({
  params,
}: {
  params: Promise<{ adId: string }>;
}) {
  const { adId } = await params;
  return <MerchantAdDetail adId={adId} />;
}
