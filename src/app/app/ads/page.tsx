import { ProviderNeutralAdsScreen } from "@/modules/ads/components/ProviderNeutralAdsScreen";
import { WindsorReportsPanel } from "@/modules/ads/components/WindsorReportsPanel";
export default async function AdsPage({
  searchParams,
}: {
  searchParams: Promise<{ source?: string }>;
}) {
  const query = await searchParams;
  return query.source !== "native" ? (
    <WindsorReportsPanel overview />
  ) : (
    <ProviderNeutralAdsScreen />
  );
}
