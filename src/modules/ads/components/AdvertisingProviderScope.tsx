"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { launchFeatures } from "@/shared/config/features";

export type AdvertisingProviderFilter = "ALL" | "META" | "TIKTOK" | "GOOGLE_ADS";

const providers: Array<{ value: AdvertisingProviderFilter; label: string }> = ([
  { value: "ALL", label: "All" },
  { value: "META", label: "Meta" },
  { value: "TIKTOK", label: "TikTok" },
  { value: "GOOGLE_ADS", label: "Google" },
] as Array<{ value: AdvertisingProviderFilter; label: string }>).filter(
  ({ value }) => (launchFeatures.googleAds || value !== "GOOGLE_ADS") && (launchFeatures.tiktok || value !== "TIKTOK"),
);

export function advertisingProviderFromQuery(value: string | null): AdvertisingProviderFilter {
  if (value === "META" || (launchFeatures.tiktok && value === "TIKTOK") || (launchFeatures.googleAds && value === "GOOGLE_ADS")) return value;
  return "ALL";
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
        <Link className="text-action" href="/app/ads?source=windsor">Meta via Windsor</Link>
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
