"use client";

import { marketingFeatures } from "@/shared/config/features";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export type AdvertisingProviderFilter = "ALL" | "META" | "TIKTOK" | "GOOGLE_ADS";

const allProviders: Array<{ value: AdvertisingProviderFilter; label: string }> = [
  { value: "ALL", label: "All channels" },
  { value: "META", label: "Meta" },
  { value: "TIKTOK", label: "TikTok" },
  { value: "GOOGLE_ADS", label: "Google Ads" },
];

const providers = allProviders.filter(item => item.value === "TIKTOK" || (item.value === "META" && Boolean(marketingFeatures.meta)) || (item.value === "GOOGLE_ADS" && Boolean(marketingFeatures.googleAds)) || (item.value === "ALL" && (Boolean(marketingFeatures.meta) || Boolean(marketingFeatures.googleAds))));

export const advertisingProviderOptions = providers;

export function advertisingProviderFromQuery(value: string | null): AdvertisingProviderFilter {
  return providers.some(item => item.value === value) ? value as AdvertisingProviderFilter : "TIKTOK";
}

export function AdvertisingProviderScope({ provider }: { provider: AdvertisingProviderFilter }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  function selectProvider(next: AdvertisingProviderFilter) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "ALL") params.delete("provider");
    else params.set("provider", next);
    params.delete("source");
    params.delete("accountId");
    params.delete("currency");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <section className="v3-home-summary marketing-provider-scope" aria-label="Advertising provider scope">
      <div>
        <span>Provider</span>
        <strong>{providers.find((item) => item.value === provider)?.label ?? "All"}</strong>
        <small>Provider attribution remains separate from Shopify commerce truth.</small>
      </div>
      <div className="currency-switcher" role="group" aria-label="Advertising provider">
        {providers.map((item) => (
          <button
            key={item.value}
            type="button"
            className={provider === item.value ? "active" : ""}
            aria-pressed={provider === item.value}
            onClick={() => selectProvider(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </section>
  );
}
