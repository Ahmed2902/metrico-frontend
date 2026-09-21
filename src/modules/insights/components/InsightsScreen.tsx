"use client";

import Link from "next/link";
import { useMemo } from "react";
import { getPixelBehaviorOverview } from "@/modules/pixel/pixel.api";
import { pixelLiveRange } from "@/modules/pixel/pixel-live-range";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { getOverviewDashboard } from "@/modules/overview/overview.api";
import type { MerchantInsight, PixelEvidenceState } from "../insights.engine";
import { buildVerifiedMerchantBrief } from "../insights.guardrails";

export function InsightsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const dashboard = useApiResource(
    storeId ? `analytics-dashboard:${storeId}` : null,
    ({ fresh }) => getOverviewDashboard(storeId!, { fresh }),
  );
  const pixelInstalled = store?.pixelInstallation?.status === "ACTIVE";
  const liveRange = pixelLiveRange(store?.ianaTimezone ?? "UTC", 30);
  const pixel = useApiResource(
    storeId && pixelInstalled ? `overview-pixel:${storeId}:${liveRange.from}:${liveRange.to}` : null,
    () => getPixelBehaviorOverview(storeId!, liveRange),
  );

  const pixelState: PixelEvidenceState = !pixelInstalled
    ? "inactive"
    : pixel.error
      ? "error"
      : pixel.data
        ? "ready"
        : "loading";

  const brief = useMemo(() => {
    if (!dashboard.data || !dashboard.data.overview.availability.shopify.connected) return null;
    return buildVerifiedMerchantBrief({
      dashboard: dashboard.data,
      pixel: pixel.data ?? null,
      pixelState,
      pixelError: pixel.error,
    });
  }, [dashboard.data, pixel.data, pixel.error, pixelState]);

  if (!store) return null;

  if (dashboard.loading && !dashboard.data) {
    return (
      <div className="feature-page v3-insights-page">
        <PageHeader eyebrow="Business brief" title="Insights" description="Turning verified store data into a clear list of changes, risks and next actions." />
        <StatePanel title="Reading your business…" description="Stride is combining commerce, advertising, inventory, decisions and storefront data into one brief." />
      </div>
    );
  }

  if (dashboard.error || !dashboard.data) {
    return (
      <div className="feature-page v3-insights-page">
        <PageHeader eyebrow="Business brief" title="Insights" description="Clear explanations grounded in Stride data." />
        <StatePanel tone="error" title="Insights could not be built." description={dashboard.error ?? "The business dashboard did not return enough data to generate the brief."} action={<button className="secondary-button" type="button" onClick={() => void dashboard.reload()}>Retry</button>} />
      </div>
    );
  }

  if (!dashboard.data.overview.availability.shopify.connected) {
    return (
      <div className="feature-page v3-insights-page">
        <PageHeader eyebrow="Business brief" title="Insights" description="Clear explanations grounded in verified Stride data." />
        <StatePanel eyebrow="SHOPIFY REQUIRED" title="Connect Shopify before Stride explains the business." description="Shopify orders, refunds and product economics establish the commerce source of truth first." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} />
      </div>
    );
  }

  if (!brief) {
    return (
      <div className="feature-page v3-insights-page">
        <PageHeader eyebrow="Business brief" title="Insights" description="Clear explanations grounded in Stride data." />
        <StatePanel tone="error" title="Insights could not be built." description="The current verified data was not sufficient to generate the brief." />
      </div>
    );
  }

  const refresh = async () => {
    await dashboard.reload();
    if (pixelInstalled) await pixel.reload();
  };

  return (
    <div className="feature-page v3-insights-page">
      <PageHeader
        eyebrow="Business brief"
        title="Insights"
        description="What changed, what needs attention and what to do next — calculated from your connected store data."
        actions={(
          <>
            <button className="secondary-button" type="button" disabled={dashboard.loading || pixel.loading} onClick={() => void refresh()}>Refresh</button>
            <Link className="primary-button" href="/app/intelligence">Open decisions</Link>
          </>
        )}
      />

      <section className="v3-insights-hero">
        <div className="v3-insights-hero-copy">
          <div className="v3-insights-kicker"><span className="v3-insights-status-dot" />Verified business brief</div>
          <h2>{brief.headline}</h2>
          <p>{brief.summary}</p>
          <div className="v3-insights-meta"><span>{brief.period}</span><span>Calculated by Stride</span><span>Connected data only</span></div>
        </div>
        <div className="v3-insights-hero-actions">
          <Link href="/app/analytics">Performance</Link>
          <Link href="/app/ads">Advertising</Link>
          <Link href="/app/inventory">Inventory</Link>
          <Link href="/app/behavior">Storefront</Link>
        </div>
      </section>

      <main className="v3-insights-brief v3-insights-brief-full">
        <BriefSection eyebrow="What changed" title="What moved in the business" description="Current period compared with the immediately preceding period." items={brief.changes} empty="No reliable period-over-period movement is available yet." />
        <BriefSection eyebrow="Needs attention" title="What deserves attention first" description="Important efficiency, inventory, economics and data-quality issues are prioritized here." items={brief.attention} empty="No urgent issue is currently surfaced from the data available to this brief." />
        <BriefSection eyebrow="Positive signals" title="What is moving in the right direction" description="Improvements stay visible so the brief is not just a list of problems." items={brief.positives} empty="No strong positive period-over-period signal crossed the explanation threshold yet." />

        <section className="v3-insights-section">
          <div className="v3-insights-section-head"><div><span>Next actions</span><h2>A practical order of operations</h2><p>Prioritized from current findings and observed data.</p></div></div>
          {brief.actions.length ? (
            <ol className="v3-insights-actions">
              {brief.actions.map((item, index) => (
                <li key={item.id}><span>{index + 1}</span><div><strong>{item.title}</strong><p>{item.body}</p></div><Link href={item.href}>{item.actionLabel} →</Link></li>
              ))}
            </ol>
          ) : <div className="v3-insights-empty">No immediate action is required from the data currently available.</div>}
        </section>

        <section className="v3-insights-section">
          <div className="v3-insights-section-head"><div><span>Data sources</span><h2>What this brief is based on</h2><p>Shopify truth, Meta attribution and first-party Pixel observations stay separate rather than being silently blended.</p></div><Link className="text-action" href="/app/settings/data-quality">Open data health →</Link></div>
          <div className="v3-insights-source-grid">
            {brief.sources.map((source) => (
              <article className={`v3-insights-source v3-insights-source-${source.state}`} key={source.label}><div><i /><strong>{source.label}</strong></div><p>{source.detail}</p></article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

function BriefSection({ eyebrow, title, description, items, empty }: { eyebrow: string; title: string; description: string; items: MerchantInsight[]; empty: string }) {
  return (
    <section className="v3-insights-section">
      <div className="v3-insights-section-head"><div><span>{eyebrow}</span><h2>{title}</h2><p>{description}</p></div></div>
      {items.length ? (
        <div className="v3-insight-list">
          {items.map((item) => <article className={`v3-insight-row v3-insight-${item.tone}`} key={item.id}><i /><div><strong>{item.title}</strong><p>{item.body}</p></div>{item.href && item.actionLabel ? <Link href={item.href}>{item.actionLabel} →</Link> : null}</article>)}
        </div>
      ) : <div className="v3-insights-empty">{empty}</div>}
    </section>
  );
}
