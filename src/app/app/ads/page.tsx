import { redirect } from "next/navigation";
import { ProviderNeutralAdsScreen } from "@/modules/ads/components/ProviderNeutralAdsScreen";
import { WindsorReportsPanel } from "@/modules/ads/components/WindsorReportsPanel";
export default async function AdsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  if (!query.source) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (Array.isArray(value)) value.forEach(item => params.append(key, item));
      else if (value !== undefined) params.set(key, value);
    }
    params.set("source", query.provider === "TIKTOK" || query.provider === "GOOGLE_ADS" ? "native" : "windsor");
    redirect(`/app/ads?${params}`);
  }
  return query.source === "windsor" ? (
    <WindsorReportsPanel overview />
  ) : (
    <ProviderNeutralAdsScreen />
  );
}
