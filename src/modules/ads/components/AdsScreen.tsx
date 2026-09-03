"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { MetaAd, MetaCampaign, MetaInsight, MetaStatus, Paged, TikTokStatus } from "@/modules/advertising/advertising.types";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, relativeTime } from "@/shared/lib/format";
import { useStorePagedResource } from "@/shared/hooks/useStorePagedResource";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { dateWindow, summarizeMeta } from "../paid-monitoring";

export function AdsScreen() {
  const { store } = useSession();
  const window = useMemo(() => dateWindow(14), []);
  const metaStatus = useStoreResource<MetaStatus>(store ? "/integrations/meta/status" : null);
  const tiktokStatus = useStoreResource<TikTokStatus>(store ? "/integrations/tiktok/status" : null);
  const metaReady = Boolean(metaStatus.data?.connected && metaStatus.data.configured);
  const tiktokReady = Boolean(tiktokStatus.data?.status === "ACTIVE" && tiktokStatus.data.selectedAdvertiserIds.length);

  const campaigns = useStoreResource<Paged<MetaCampaign>>(metaReady ? "/integrations/meta/campaigns?page=1&limit=1" : null);
  const ads = useStoreResource<Paged<MetaAd>>(metaReady ? "/integrations/meta/ads?page=1&limit=1" : null);
  const insights = useStorePagedResource<MetaInsight>(metaReady ? `/integrations/meta/insights?from=${window.from}&to=${window.to}` : null, 50);

  if (!store) return null;

  const summary = summarizeMeta(insights.data?.items ?? []);
  const reportingComplete = insights.data?.complete === true;

  return (
    <div className="feature-page v1-advertising-overview">
      <PageHeader
        eyebrow="Advertising · Meta-first V1"
        title="Advertising"
        description="Meta is the paid-media source of truth for the V1 launch workspace. Provider-attributed metrics stay explicitly labeled and never overwrite Shopify commerce truth."
        actions={<Link className="secondary-button" href="/app/integrations">Manage Meta connection</Link>}
      />

      {!metaReady ? (
        <StatePanel
          eyebrow="META REQUIRED"
          title="Connect Meta Ads to open the launch advertising workspace."
          description="Stride V1 only needs the base read permission plus a selected ad account for core campaign, ad-set, ad and creative monitoring. Optional catalog/business permissions must not block the core analytics flow."
          action={<Link className="primary-button" href="/app/integrations">Connect Meta Ads</Link>}
        />
      ) : (
        <>
          <section className="v1-advertising-hero">
            <div>
              <SourceBadge source="META" />
              <span>Provider reporting · current 14d</span>
              <strong>{reportingComplete && summary.currency && !summary.currencyConflict ? formatMoney(summary.spend, summary.currency) : reportingComplete ? "Spend unavailable" : "Reporting partial"}</strong>
              <p>{formatNumber(summary.impressions)} impressions · {formatNumber(summary.clicks)} clicks · synced {relativeTime(metaStatus.data?.connection?.lastSyncedAt)}</p>
            </div>
            <div className="v1-advertising-hero-meta">
              <div><span>Provider ROAS</span><strong>{reportingComplete && summary.roas != null ? `${summary.roas.toFixed(2)}×` : "—"}</strong></div>
              <div><span>Campaigns</span><strong>{formatNumber(campaigns.data?.total)}</strong></div>
              <div><span>Ads</span><strong>{formatNumber(ads.data?.total)}</strong></div>
            </div>
          </section>

          {!reportingComplete && !insights.loading ? (
            <div className="reporting-warning"><span>Partial Meta window</span><strong>Stride is withholding full-window money conclusions.</strong><p>{formatNumber(insights.data?.items.length)} of {formatNumber(insights.data?.total)} insight rows are loaded. Delivery remains visible; complete spend/ROAS conclusions wait for full coverage.</p></div>
          ) : null}

          {insights.error ? <StatePanel tone="error" title="Meta reporting could not be loaded." description={insights.error} /> : null}

          <section className="v1-advertising-nav-grid">
            <HierarchyCard href="/app/ads/campaigns" eyebrow="01" title="Campaigns" description="Status, objective, provider budget, spend, purchases, ROAS, CTR and CPC." />
            <HierarchyCard href="/app/ads/ad-sets" eyebrow="02" title="Ad Sets" description="Optimization, billing, budget and observed delivery at ad-set grain." />
            <HierarchyCard href="/app/ads/ads" eyebrow="03" title="Ads" description="Historical ad delivery, creative context and explicit Shopify mapping confidence." />
            <HierarchyCard href="/app/ads/creatives" eyebrow="04" title="Creatives" description="Creative previews and historical performance symptoms without predictive fatigue scores." />
          </section>

          <div className="v1-advertising-grid">
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>What V1 can say now</span><h2>Observed Meta evidence</h2></div><StatusBadge status="READ ONLY" tone="good" /></div>
              <div className="v1-evidence-list">
                <div><strong>Provider attribution stays provider attribution.</strong><span>Meta-attributed purchase value and ROAS are not relabeled as Shopify revenue.</span></div>
                <div><strong>Budget comes from Meta state.</strong><span>Stride never infers configured budget from realized spend.</span></div>
                <div><strong>Historical symptoms, not predictions.</strong><span>Future fatigue logic will say repeat exposure increased while engagement weakened—not “82% fatigue probability.”</span></div>
                <div><strong>Comparison is the next backend step.</strong><span>Current-period rows are real today; current-vs-baseline driver decomposition moves to backend #41 analytics contracts.</span></div>
              </div>
            </section>

            <aside className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Secondary provider</span><h2>TikTok</h2></div><StatusBadge status={tiktokReady ? "CONNECTED" : "OPTIONAL"} tone={tiktokReady ? "good" : "neutral"} /></div>
              <div className="v1-secondary-provider-card">
                <p>The TikTok integration remains available for continuity, but Shopify + Meta define Stride V1 launch intelligence and primary navigation.</p>
                <Link href={tiktokReady ? "/app/ads/tiktok" : "/app/integrations"}>{tiktokReady ? "Open existing TikTok monitor →" : "Manage integrations →"}</Link>
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function HierarchyCard({ href, eyebrow, title, description }: { href: string; eyebrow: string; title: string; description: string }) {
  return <Link className="v1-hierarchy-card" href={href}><span>{eyebrow}</span><strong>{title}</strong><p>{description}</p><small>Open →</small></Link>;
}
