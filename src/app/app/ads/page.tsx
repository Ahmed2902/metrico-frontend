import { ProviderNeutralAdsScreen } from "@/modules/ads/components/ProviderNeutralAdsScreen";
import { MakeReportsPanel } from "@/modules/ads/components/MakeReportsPanel";
export default async function AdsPage({
  searchParams,
}: {
  searchParams: Promise<{ source?: string }>;
}) {
  const query = await searchParams;
  return query.source === "make" || query.source === "windsor" ? (
    <MakeReportsPanel overview />
  ) : (
    <ProviderNeutralAdsScreen />
  );
}
