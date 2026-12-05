"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { RankedBars } from "@/shared/components/analytics/RankedBars";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, titleCase } from "@/shared/lib/format";
import { getPixelAttributionSources } from "../pixel-attribution.api";
import { pixelLiveRange } from "../pixel-live-range";

export function StorefrontSourcePreview() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const installed = store?.pixelInstallation?.status === "ACTIVE";
  const range = pixelLiveRange(store?.ianaTimezone ?? "UTC", 30);
  const source = useApiResource(
    storeId && installed ? `storefront-source-preview:${storeId}:${range.from}:${range.to}` : null,
    () => getPixelAttributionSources(storeId!, { ...range, page: 1, limit: 8 }),
  );

  if (!store || !installed) return null;

  return (
    <section className="v1-data-surface storefront-source-preview">
      <div className="v1-data-toolbar">
        <div><span>Traffic sources</span><h2>Sources that touched observed storefront sessions</h2></div>
        <Link className="text-action" href="/app/tracking/classic/attribution">Full attribution →</Link>
      </div>
      {source.error ? <StatePanel tone="error" title="Traffic-source evidence could not be loaded." description={source.error} action={<button className="secondary-button" type="button" onClick={() => void source.reload()}>Retry</button>} /> : source.data?.items.length ? (
        <div className="p-4">
          <RankedBars items={source.data.items.map((item) => ({
            label: sourceLabel(item.source ?? item.dimensionKey),
            value: item.current.touchedSessions,
            displayValue: formatNumber(item.current.touchedSessions),
            meta: item.current.linkedPurchaseSessions ? `${formatNumber(item.current.linkedPurchaseSessions)} linked purchases` : "touched sessions · overlaps possible",
            tone: item.source === "META" ? "paid" : "info",
          }))} />
          <p className="data-footnote compact">Source-touch evidence is descriptive and non-unique across sources: one observed session can contribute to multiple source bars. Meta remains combined here when the persisted attribution source does not identify Facebook vs Instagram; individual Sessions split the surface only when UTM/referrer evidence supports it.</p>
        </div>
      ) : <StatePanel title={source.loading ? "Loading traffic sources…" : "No traffic-source evidence yet."} description="Sources appear after Metrico Pixel has observed and rolled up storefront sessions." />}
    </section>
  );
}

function sourceLabel(source: string) {
  if (source === "META") return "Meta";
  if (source === "REFERRER") return "Referring site";
  if (source === "UTM") return "Campaign link";
  return titleCase(source);
}
