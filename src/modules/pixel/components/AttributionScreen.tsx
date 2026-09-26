"use client";

import Link from "next/link";
import { useState } from "react";
import { formatChange, formatPercent } from "@/modules/analytics/analytics.formatters";
import { getBillingState } from "@/modules/billing/billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import {
  getPixelAttributionMetaAds,
  getPixelAttributionPaths,
  getPixelAttributionSources,
  getPixelMappingEvidence,
} from "../pixel-attribution.api";
import { pixelLiveRange } from "../pixel-live-range";
import type {
  PixelAttributionList,
  PixelAttributionPaths,
  PixelMappingEvidence,
  PixelMappingEvidenceTargetType,
} from "../pixel-attribution.types";

const PAGE_SIZE = 50;

type AttributionTab = "SOURCES" | "META_ADS" | "PATHS" | "MAPPING";

export function AttributionScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [tab, setTab] = useState<AttributionTab>("SOURCES");
  const [page, setPage] = useState(1);
  const [targetType, setTargetType] = useState<PixelMappingEvidenceTargetType>("PRODUCT");

  const pixel = store?.pixelInstallation ?? null;
  const installed = pixel?.status === "ACTIVE";
  const range = pixelLiveRange(store?.ianaTimezone ?? "UTC", 30);
  const rangeKey = `${range.from}:${range.to}`;
  const billing = useApiResource(
    storeId ? `billing:attribution:${storeId}` : null,
    () => getBillingState(storeId!),
  );
  const advancedAllowed = Boolean(
    billing.data?.accessActive && billing.data.entitlements.advancedAttribution,
  );

  const sources = useApiResource<PixelAttributionList>(
    storeId && installed && tab === "SOURCES" ? `pixel-attribution-sources:${storeId}:${page}:${rangeKey}` : null,
    () => getPixelAttributionSources(storeId!, { ...range, page, limit: PAGE_SIZE }),
  );
  const metaAds = useApiResource<PixelAttributionList>(
    storeId && installed && tab === "META_ADS" ? `pixel-attribution-meta:${storeId}:${page}:${rangeKey}` : null,
    () => getPixelAttributionMetaAds(storeId!, { ...range, page, limit: PAGE_SIZE }),
  );
  const paths = useApiResource<PixelAttributionPaths>(
    storeId && installed && advancedAllowed && tab === "PATHS"
      ? `pixel-attribution-paths:${storeId}:${page}:${rangeKey}`
      : null,
    () => getPixelAttributionPaths(storeId!, { ...range, page, limit: PAGE_SIZE }),
  );
  const mapping = useApiResource<PixelMappingEvidence>(
    storeId && installed && advancedAllowed && tab === "MAPPING"
      ? `pixel-mapping-evidence:${storeId}:${targetType}:${page}:${rangeKey}`
      : null,
    () => getPixelMappingEvidence(storeId!, targetType, { ...range, page, limit: PAGE_SIZE }),
  );

  if (!store) return null;

  const active = tab === "SOURCES" ? sources : tab === "META_ADS" ? metaAds : tab === "PATHS" ? paths : mapping;
  const quality = active.data?.dataQuality;
  const pagination = active.data?.pagination;
  const totalPages = pagination ? Math.max(1, Math.ceil(pagination.total / Math.max(1, pagination.limit))) : 1;

  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow="First-party attribution evidence"
        title="Journey Attribution"
        description="Describe observed first-party touches before exact Shopify-linked purchases. First touch, last touch, assists and paths are descriptive journey evidence—not causal lift or incrementality."
        actions={<><Link className="primary-button" href="/app/behavior/sessions">Session explorer</Link><Link className="secondary-button" href="/app/behavior">Storefront behavior</Link><Link className="secondary-button" href="/app/ads/mappings">Mapping review</Link><button className="secondary-button" type="button" disabled={!installed} onClick={() => void active.reload()}>Refresh</button></>}
      />

      {!installed ? <StatePanel eyebrow="STRIDE PIXEL REQUIRED" title="Install Stride Pixel before using journey attribution." description={pixel?.lastError ?? "Attribution is built from first-party journey touches joined to exact non-test, non-cancelled Shopify orders."} action={<Link className="primary-button" href="/app/integrations">Open Pixel setup</Link>} /> : null}

      {installed ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="STRIDE" label="First-party journey" /><strong>Live 30-day retained journey evidence</strong><span>{range.from} → {range.to} · last storefront event {relativeTime(pixel?.lastEventAt)}</span></div>
            <div className="v1-context-caveat"><StatusBadge status={quality?.state ?? "LOADING"} tone={quality?.state === "READY" ? "good" : quality?.state === "DEGRADED" ? "warn" : "neutral"} /><span>Rollup {relativeTime(quality?.lastRolledUpAt)}</span></div>
          </section>

          <section className="v1-data-surface">
            <div className="inventory-filter-row px-4 py-3" aria-label="Attribution view">
              <button className={tab === "SOURCES" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeTab("SOURCES")}>Sources</button>
              <button className={tab === "META_ADS" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeTab("META_ADS")}>Exact Meta ads</button>
              <button className={tab === "PATHS" ? "filter-chip active" : "filter-chip"} type="button" disabled={!advancedAllowed} title={!advancedAllowed ? "Pro feature" : undefined} onClick={() => changeTab("PATHS")}>Paths{advancedAllowed ? "" : " · Pro"}</button>
              <button className={tab === "MAPPING" ? "filter-chip active" : "filter-chip"} type="button" disabled={!advancedAllowed} title={!advancedAllowed ? "Pro feature" : undefined} onClick={() => changeTab("MAPPING")}>Mapping evidence{advancedAllowed ? "" : " · Pro"}</button>
            </div>

            {billing.error ? <StatePanel tone="error" eyebrow="PLAN ACCESS" title="Stride could not verify advanced attribution access." description={billing.error} action={<button className="secondary-button" type="button" onClick={() => void billing.reload()}>Retry plan status</button>} /> : null}
            {billing.data && billing.data.accessActive && !advancedAllowed ? <StatePanel eyebrow="PRO" title="Attribution Paths and Pixel-assisted mapping evidence are available on Pro." description="Essentials keeps source-level and exact-ad attribution. Pro adds cross-session path analysis and Pixel-assisted Product × Ads mapping evidence." /> : null}

            {quality?.limitations.length ? <StatePanel tone={quality.state === "DEGRADED" ? "error" : "default"} eyebrow="ATTRIBUTION DATA QUALITY" title="This attribution view has active limitations." description={quality.limitations.map(titleCase).join(" · ")} /> : null}

            {active.error ? <StatePanel tone="error" title={`${tabTitle(tab)} could not be loaded.`} description={active.error} action={<button className="secondary-button" type="button" onClick={() => void active.reload()}>Retry</button>} /> : null}
            {active.loading ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div> : null}

            {tab === "SOURCES" && sources.data ? <AttributionTable data={sources.data} mode="SOURCE" /> : null}
            {tab === "META_ADS" && metaAds.data ? <AttributionTable data={metaAds.data} mode="META_AD" /> : null}
            {tab === "PATHS" && paths.data ? <PathTable data={paths.data} /> : null}
            {tab === "MAPPING" && mapping.data ? <MappingEvidenceTable data={mapping.data} targetType={targetType} onTargetType={(next) => { setTargetType(next); setPage(1); }} /> : null}

            {pagination ? <Pagination page={page} total={pagination.total} totalPages={totalPages} onPage={setPage} /> : null}
          </section>

          {active.data?.methodology ? (
            <section className="v1-source-footer">
              <div><span>Interpretation boundary</span><strong>{active.data.methodology.interpretation}</strong><small>{active.data.methodology.purchaseTruth}</small></div>
              <div className="flex flex-wrap gap-2"><SourceBadge source="STRIDE" label="Observed journey" /><SourceBadge source="SHOPIFY" label="Purchase truth" /></div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );

  function changeTab(next: AttributionTab) {
    if ((next === "PATHS" || next === "MAPPING") && !advancedAllowed) return;
    setTab(next);
    setPage(1);
  }
}

function AttributionTable({ data, mode }: { data: PixelAttributionList; mode: "SOURCE" | "META_AD" }) {
  if (!data.items.length) return <StatePanel title={`No ${mode === "SOURCE" ? "source" : "exact Meta-ad"} attribution evidence yet.`} description="Attribution rows appear after eligible first-party sessions are rolled up and exact Shopify purchase links exist." />;
  return (
    <div className="table-wrap">
      <table className="v1-analytics-table">
        <thead><tr><th>{mode === "SOURCE" ? "Source" : "Meta ad"}</th><th>Touched sessions</th><th>Linked purchases</th><th>Touch → purchase</th><th>First touch</th><th>Last touch</th><th>Assists</th><th>Cross-session</th><th>Avg journey</th><th>vs prior purchases</th><th /></tr></thead>
        <tbody>{data.items.map((item) => {
          const label = mode === "SOURCE" ? titleCase(item.source ?? item.dimensionKey.replace(/^source:/, "")) : item.ad?.name ?? item.metaAdExternalId ?? "Unresolved Meta ad";
          return (
            <tr key={item.dimensionKey}>
              <td><div className="v1-table-primary"><strong>{label}</strong><span>{mode === "META_AD" ? item.metaAdExternalId ?? item.dimensionKey : "Observed source identity"}</span></div></td>
              <td>{formatNumber(item.current.touchedSessions)}</td>
              <td>{formatNumber(item.current.linkedPurchaseSessions)}</td>
              <td>{formatPercent(item.current.touchToPurchaseRate)}</td>
              <td>{formatNumber(item.current.firstTouchPurchaseSessions)}</td>
              <td>{formatNumber(item.current.lastTouchPurchaseSessions)}</td>
              <td>{formatNumber(item.current.assistedPurchaseSessions)}</td>
              <td>{formatNumber(item.current.crossSessionPurchaseSessions)}</td>
              <td>{formatDuration(item.current.averageJourneyToPurchaseMs)}</td>
              <td>{formatChange(item.change.linkedPurchaseSessions)}</td>
              <td>{mode === "META_AD" && item.ad ? <Link className="row-action" href={`/app/ads/ads/${item.ad.id}`}>Inspect ad ↗</Link> : ""}</td>
            </tr>
          );
        })}</tbody></table>
    </div>
  );
}

function PathTable({ data }: { data: PixelAttributionPaths }) {
  if (!data.items.length) return <StatePanel title="No journey paths have been rolled up yet." description="Session paths are denominator-bearing observed sessions; purchase-journey paths are purchase-only descriptive sequences." />;
  return (
    <div className="table-wrap">
      <table className="v1-analytics-table">
        <thead><tr><th>Observed path</th><th>Kind</th><th>Sessions</th><th>Linked purchases</th><th>Purchase rate</th><th>Cross-session</th><th>Avg journey</th><th>vs prior purchases</th></tr></thead>
        <tbody>{data.items.map((item) => <tr key={item.path}><td><div className="v1-table-primary"><strong>{prettyPath(item.path)}</strong><span>{item.current.kind === "PURCHASE_JOURNEY" ? "Purchase-only sequence" : "Observed session sequence"}</span></div></td><td><StatusBadge status={item.current.kind} tone={item.current.kind === "PURCHASE_JOURNEY" ? "info" : "neutral"} /></td><td>{item.current.kind === "PURCHASE_JOURNEY" ? "—" : formatNumber(item.current.sessions)}</td><td>{formatNumber(item.current.linkedPurchaseSessions)}</td><td>{formatPercent(item.current.purchaseRate)}</td><td>{formatNumber(item.current.crossSessionPurchaseSessions)}</td><td>{formatDuration(item.current.averageJourneyToPurchaseMs)}</td><td>{formatChange(item.change.linkedPurchaseSessions)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function MappingEvidenceTable({
  data,
  targetType,
  onTargetType,
}: {
  data: PixelMappingEvidence;
  targetType: PixelMappingEvidenceTargetType;
  onTargetType(next: PixelMappingEvidenceTargetType): void;
}) {
  return (
    <>
      <div className="v1-data-toolbar border-t border-[var(--v3-border)]">
        <div><span>Pixel-only association evidence</span><h2>{targetType === "PRODUCT" ? "Product" : "Collection"} mapping suggestions</h2></div>
        <div className="flex gap-2"><button className={targetType === "PRODUCT" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => onTargetType("PRODUCT")}>Products</button><button className={targetType === "COLLECTION" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => onTargetType("COLLECTION")}>Collections</button></div>
      </div>

      <div className="v1-context-bar mx-4 mb-4">
        <div className="v1-context-main"><strong>Review threshold</strong><span>≥ {data.thresholds.minimumInteractedSessions} interacted sessions · ≥ {formatPercent(data.thresholds.minimumViewRate)} view rate</span></div>
        <div className="v1-context-caveat"><strong>Pixel-only confidence cap {formatPercent(data.thresholds.maximumPixelOnlySuggestedConfidence)}</strong><span>Exact activation threshold remains higher; these rows never activate mappings automatically.</span></div>
      </div>

      {!data.items.length ? <StatePanel title="No first-party mapping evidence exists for this target type yet." description="Exact Meta touch identity and exact Shopify entity interaction must coexist in rolled-up sessions before this evidence appears." /> : (
        <div className="table-wrap">
          <table className="v1-analytics-table">
            <thead><tr><th>Meta ad</th><th>Observed Shopify target</th><th>Sessions</th><th>Views</th><th>Add to cart</th><th>Linked purchases</th><th>View rate</th><th>Purchase rate</th><th>Suggestion</th><th>Confidence</th><th /></tr></thead>
            <tbody>{data.items.map((item, index) => {
              const target = item.product?.title ?? item.collection?.title ?? item.productExternalId ?? item.collectionExternalId ?? "Unresolved Shopify identity";
              return (
                <tr key={`${item.ad?.metaAdId ?? "ad"}:${target}:${index}`}>
                  <td><div className="v1-table-primary"><strong>{item.ad?.name ?? "Unresolved synced ad"}</strong><span>{item.ad?.metaAdId ?? "No current Meta entity"}</span></div></td>
                  <td><div className="v1-table-primary"><strong>{target}</strong><span>{item.existingMapping ? `${item.existingMapping.isMerchantConfirmed ? "Merchant-confirmed" : "Existing"} ${titleCase(item.existingMapping.source)}` : "No active matching mapping"}</span></div></td>
                  <td>{formatNumber(item.evidence.interactedSessions)}</td>
                  <td>{formatNumber(item.evidence.viewedSessions)}</td>
                  <td>{formatNumber(item.evidence.addToCartSessions)}</td>
                  <td>{formatNumber(item.evidence.linkedPurchaseSessions)}</td>
                  <td>{formatPercent(item.evidence.viewRate)}</td>
                  <td>{formatPercent(item.evidence.linkedPurchaseRate)}</td>
                  <td><StatusBadge status={item.suggestion.status} tone={mappingSuggestionTone(item.suggestion.status)} /></td>
                  <td>{formatPercent(item.suggestion.suggestedConfidence)}</td>
                  <td><Link className="row-action" href="/app/ads/mappings">Review mapping ↗</Link></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
      <div className="data-footnote"><strong>Boundary:</strong> {data.items[0]?.suggestion.limitation ?? "First-party behavioral association is mapping evidence, not exclusive-target proof."}</div>
    </>
  );
}

function Pagination({ page, total, totalPages, onPage }: { page: number; total: number; totalPages: number; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} rows · page {page} of {totalPages}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}

function tabTitle(tab: AttributionTab) {
  if (tab === "SOURCES") return "Source attribution";
  if (tab === "META_ADS") return "Exact Meta-ad attribution";
  if (tab === "PATHS") return "Journey paths";
  return "Mapping evidence";
}

function prettyPath(path: string) {
  return path.replace(/^SESSION:/, "").replace(/^JOURNEY:/, "").split(">").map(titleCase).join(" → ");
}

function formatDuration(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  const minutes = value / 60_000;
  if (minutes < 60) return `${minutes.toFixed(minutes < 10 ? 1 : 0)} min`;
  const hours = minutes / 60;
  if (hours < 48) return `${hours.toFixed(hours < 10 ? 1 : 0)} hr`;
  return `${(hours / 24).toFixed(1)} days`;
}

function mappingSuggestionTone(status: string) {
  if (status === "SUPPORTS_EXISTING") return "good" as const;
  if (status === "CONFLICTS_WITH_MERCHANT_MAPPING") return "danger" as const;
  if (status === "REVIEW_SUGGESTION") return "warn" as const;
  if (status === "POSSIBLE_SHARED_SCOPE") return "info" as const;
  return "neutral" as const;
}
