"use client";

import { useSession } from "@/modules/session/SessionProvider";
import { activeAdChannels, countAdChannels } from "@/shared/config/ad-channels";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export type AdvertisingProviderFilter = "ALL" | "META" | "TIKTOK" | "GOOGLE_ADS";

const allProviders: Array<{ value: AdvertisingProviderFilter; label: string }> = [
  { value: "ALL", label: "All channels" },
  { value: "META", label: "Meta" },
  { value: "TIKTOK", label: "TikTok" },
  { value: "GOOGLE_ADS", label: "Google Ads" },
];

/**
 * The channels the selected store has connected, in a stable order. "All channels" appears only when
 * there is more than one to combine. Read at render time, so it follows the store.
 */
export function currentAdvertisingProviderOptions() {
  const channels = { meta: activeAdChannels.meta, tiktok: activeAdChannels.tiktok, googleAds: activeAdChannels.googleAds };
  const several = countAdChannels(channels) > 1;
  return allProviders.filter(
    (item) =>
      (item.value === "ALL" && several) ||
      (item.value === "META" && channels.meta) ||
      (item.value === "TIKTOK" && channels.tiktok) ||
      (item.value === "GOOGLE_ADS" && channels.googleAds),
  );
}

/** TikTok stays the default view when it is offered, as before; otherwise the first connected channel. */
export function defaultAdvertisingProvider(): AdvertisingProviderFilter {
  const options = currentAdvertisingProviderOptions();
  if (options.some((item) => item.value === "TIKTOK")) return "TIKTOK";
  return options.find((item) => item.value !== "ALL")?.value ?? "TIKTOK";
}

export function advertisingProviderFromQuery(value: string | null): AdvertisingProviderFilter {
  const options = currentAdvertisingProviderOptions();
  return options.some((item) => item.value === value) ? (value as AdvertisingProviderFilter) : defaultAdvertisingProvider();
}

export function AdvertisingProviderScope({ provider }: { provider: AdvertisingProviderFilter }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  // Re-render when the selected store (and so its connected channels) changes.
  useSession();
  const providers = currentAdvertisingProviderOptions();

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
