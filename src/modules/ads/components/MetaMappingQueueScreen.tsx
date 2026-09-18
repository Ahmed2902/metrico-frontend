"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPercent } from "@/modules/analytics/analytics.formatters";
import {
  getMetaAdMappings,
  getMetaMappingSummary,
} from "@/modules/advertising/meta-mapping.api";
import type { MetaMappingAd, MetaMappingScope } from "@/modules/advertising/meta-mapping.types";
import { useSession } from "@/modules/session/SessionProvider";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, titleCase } from "@/shared/lib/format";
import { CreativePreview } from "./CreativePreview";

const PAGE_SIZE = 50;
type ReviewFilter = "ALL" | "NEEDS_REVIEW" | "CONFIRMED" | "UNKNOWN";

export function MetaMappingQueueScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const connected = store?.metaConnection?.status === "ACTIVE";
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ReviewFilter>("ALL");
  const summary = useApiResource(
    storeId && connected ? `meta-mapping-summary:${storeId}` : null,
    () => getMetaMappingSummary(storeId!),
  );
  const mappings = useApiResource(
    storeId && connected ? `meta-mappings:${storeId}:${page}` : null,
    () => getMetaAdMappings(storeId!, page, PAGE_SIZE),
  );

  if (!store) return null;

  if (!connected) {
    return <StatePanel eyebrow="META REQUIRED" title="Connect Meta Ads before reviewing mappings." description="Mappings connect selected Meta ads to the Shopify products, variants and collections they actually promote." action={<Link className="primary-button" href="/app/integrations">Open integrations</Link>} />;
  }

  const needle = query.trim().toLowerCase();
  const rows = (mappings.data?.items ?? []).filter((ad) => {
    if (needle && !`${ad.name} ${ad.metaAdId} ${mappingTargetLabels(ad).join(" ")}`.toLowerCase().includes(needle)) return false;
    if (filter === "CONFIRMED") return mappingConfirmed(ad);
    if (filter === "NEEDS_REVIEW") return !mappingConfirmed(ad);
    if (filter === "UNKNOWN") return ad.targetScope === "UNKNOWN";
    return true;
  });
  const totalPages = mappings.data ? Math.max(1, Math.ceil(mappings.data.total / mappings.data.limit)) : 1;
  const exactTargets = summary.data ? exactTargetCount(summary.data.scopes) : 0;
  const sharedTargets = summary.data ? (summary.data.scopes.COLLECTION ?? 0) + (summary.data.scopes.MULTI_PRODUCT ?? 0) + (summary.data.scopes.STORE ?? 0) : 0;
  const confirmedTargets = summary.data ? summary.data.merchantConfirmedMappings + summary.data.merchantConfirmedCollectionMappings : 0;
  const unresolved = summary.data?.scopes.UNKNOWN ?? 0;

  function changeFilter(next: ReviewFilter) {
    setFilter(next);
    setPage(1);
  }

  async function reload() {
    await Promise.all([summary.reload(), mappings.reload()]);
  }

  return (
    <div className="feature-page">
      {summary.error ? <StatePanel tone="error" title="Mapping health could not be loaded." description={summary.error} action={<button className="secondary-button" type="button" onClick={() => void summary.reload()}>Retry summary</button>} /> : null}

      {summary.data ? (
        <section className="stride-v2-mapping-health" aria-label="Mapping health">
          <div><span>Meta ads in scope</span><strong>{formatNumber(summary.data.totalAds)}</strong><small>Selected ad accounts only</small></div>
          <div><span>Exact product targets</span><strong>{formatNumber(exactTargets)}</strong><small>Product, option or variant scope</small></div>
          <div><span>Shared / broad targets</span><strong>{formatNumber(sharedTargets)}</strong><small>Collection, multi-product or store scope</small></div>
          <div><span>Unresolved</span><strong>{formatNumber(unresolved)}</strong><small>{unresolved ? "Needs merchant review" : "No unresolved targets"}</small></div>
        </section>
      ) : summary.loading ? <div className="v1-table-skeleton"><i /><i /><i /><i /></div> : null}

      {summary.data ? (
        <section className="v1-context-bar">
          <div className="v1-context-main"><SourceBadge source="MAPPED" /><strong>Merchant corrections win</strong><span>{formatNumber(confirmedTargets)} confirmed target{confirmedTargets === 1 ? "" : "s"} are preserved across automatic matching reruns.</span></div>
          <div className="v1-context-caveat"><span>Stride never invents product-level spend allocation for shared or ambiguous ads.</span></div>
        </section>
      ) : null}

      <section className="v1-data-surface">
        <div className="v1-data-toolbar">
          <div><span>Meta ads</span><h2>What does each ad promote?</h2></div>
          <div className="flex items-center gap-2">
            <label className="v1-search"><span aria-hidden="true">⌕</span><input aria-label="Search mappings on this page" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search this page" /></label>
            <button className="secondary-button" type="button" disabled={mappings.loading || summary.loading} onClick={() => void reload()}>Refresh</button>
          </div>
        </div>

        <div className="inventory-filter-row border-x-0 border-t-0 rounded-none px-4 py-3" aria-label="Mapping review filters">
          <button className={filter === "ALL" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeFilter("ALL")}>All</button>
          <button className={filter === "NEEDS_REVIEW" ? "filter-chip active warn" : "filter-chip"} type="button" onClick={() => changeFilter("NEEDS_REVIEW")}>Needs review</button>
          <button className={filter === "CONFIRMED" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeFilter("CONFIRMED")}>Merchant confirmed</button>
          <button className={filter === "UNKNOWN" ? "filter-chip active danger" : "filter-chip"} type="button" onClick={() => changeFilter("UNKNOWN")}>Unresolved</button>
          {mappings.data ? <span className="filter-result-count">{formatNumber(rows.length)} shown on this page</span> : null}
        </div>

        {mappings.error ? <StatePanel tone="error" title="Mappings could not be loaded." description={mappings.error} action={<button className="secondary-button" type="button" onClick={() => void mappings.reload()}>Retry</button>} />
          : mappings.loading ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
          : rows.length ? <MappingTable rows={rows} />
          : <StatePanel title="No ads match this view." description={query || filter !== "ALL" ? "Clear the current search/filter or move to another page." : "Sync the selected Meta account and run mapping resolution before reviewing ad targets."} />}

        {mappings.data ? (
          <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(mappings.data.total)} Meta ads · page {mappings.data.page} of {totalPages}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="secondary-button" type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>
        ) : null}
      </section>
    </div>
  );
}

function MappingTable({ rows }: { rows: MetaMappingAd[] }) {
  return (
    <div className="table-wrap">
      <table className="v1-analytics-table">
        <thead><tr><th>Ad / creative</th><th>Current target</th><th>Confidence</th><th>Shopify target</th><th>Evidence</th><th>Review state</th><th /></tr></thead>
        <tbody>{rows.map((ad) => {
          const confirmed = mappingConfirmed(ad);
          const labels = mappingTargetLabels(ad);
          const sources = mappingSources(ad);
          return (
            <tr key={ad.metaAdId}>
              <td><div className="v1-creative-cell"><CreativePreview className="v1-creative-thumb" thumbnailUrl={ad.creative?.thumbnailUrl} imageUrl={ad.creative?.imageUrl} alt={ad.creative?.title ?? ad.name} /><div className="v1-table-primary"><strong>{ad.name}</strong><span>{ad.creative?.title ?? ad.metaAdId}</span></div></div></td>
              <td><StatusBadge status={ad.targetScope} tone={scopeTone(ad.targetScope)} /></td>
              <td>{formatPercent(ad.targetScopeConfidence)}</td>
              <td><div className="v1-table-primary"><strong>{labels[0] ?? scopeFallback(ad.targetScope)}</strong><span>{labels.length > 1 ? `+${labels.length - 1} more targets` : mappingTargetDetail(ad)}</span></div></td>
              <td>{sources.length ? sources.map(titleCase).join(", ") : "No strong evidence"}</td>
              <td>{confirmed ? <StatusBadge status="MERCHANT CONFIRMED" tone="good" /> : <StatusBadge status={hasCurrentMapping(ad) ? "REVIEW" : "SET TARGET"} tone={hasCurrentMapping(ad) ? "warn" : "danger"} />}</td>
              <td><Link className="row-action" href={`/app/mappings?ad=${encodeURIComponent(ad.metaAdId)}`}>{confirmed ? "Inspect" : "Review"} ↗</Link></td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

function mappingConfirmed(ad: MetaMappingAd) {
  return [...ad.productMappings, ...ad.collectionMappings].some((mapping) => mapping.isMerchantConfirmed);
}
function hasCurrentMapping(ad: MetaMappingAd) {
  return ad.productMappings.length + ad.collectionMappings.length > 0;
}
function mappingTargetLabels(ad: MetaMappingAd) {
  return [
    ...ad.productMappings.map((mapping) => mapping.variant ? `${mapping.product.title} · ${mapping.variant.title}` : mapping.product.title),
    ...ad.collectionMappings.map((mapping) => `${mapping.collection.title} collection`),
  ];
}
function mappingTargetDetail(ad: MetaMappingAd) {
  const count = ad.productMappings.length + ad.collectionMappings.length;
  if (!count) return "No active Shopify target";
  return `${count} active target${count === 1 ? "" : "s"}`;
}
function mappingSources(ad: MetaMappingAd) {
  return [...new Set([...ad.productMappings, ...ad.collectionMappings].map((mapping) => mapping.source))];
}
function exactTargetCount(scopes: Partial<Record<MetaMappingScope, number>>) {
  return (scopes.PRODUCT ?? 0) + (scopes.PRODUCT_OPTION ?? 0) + (scopes.VARIANT ?? 0);
}
function scopeTone(scope: MetaMappingScope) {
  if (scope === "PRODUCT" || scope === "PRODUCT_OPTION" || scope === "VARIANT") return "good" as const;
  if (scope === "COLLECTION" || scope === "MULTI_PRODUCT") return "info" as const;
  if (scope === "UNKNOWN") return "danger" as const;
  return "neutral" as const;
}
function scopeFallback(scope: MetaMappingScope) {
  if (scope === "STORE") return "Storefront target";
  if (scope === "UNKNOWN") return "Unresolved target";
  if (scope === "MULTI_PRODUCT") return "Shared multi-product exposure";
  return `${titleCase(scope)} target`;
}
