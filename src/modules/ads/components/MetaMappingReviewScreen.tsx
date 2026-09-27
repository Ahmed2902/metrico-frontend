"use client";

import Link from "next/link";
import { useState } from "react";
import {
  getCollectionAnalytics,
  getProductAnalytics,
  getProductAnalyticsDetail,
} from "@/modules/analytics/analytics.api";
import {
  confirmMetaAdMapping,
  getMetaAdMappingSuggestions,
  getMetaAdMappings,
  getMetaMappingSummary,
  replaceMetaAdCollectionMappings,
  replaceMetaAdProductMappings,
} from "@/modules/advertising/meta-mapping.api";
import type {
  MetaMappingAd,
  MetaMappingScope,
} from "@/modules/advertising/meta-mapping.types";
import { useSession } from "@/modules/session/SessionProvider";
import { AnalyticsKpi } from "@/modules/analytics/components/AnalyticsKpi";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { formatNumber, titleCase } from "@/shared/lib/format";

const PAGE_SIZE = 50;
const TARGET_PAGE_SIZE = 100;

type ReviewFilter = "ALL" | "NEEDS_REVIEW" | "CONFIRMED" | "UNKNOWN";
type ManualMode = "PRODUCT" | "COLLECTION";

type ManualProductTarget = {
  productId: string;
  productTitle: string;
  variantId: string | null;
  variantTitle: string | null;
};

export function MetaMappingReviewScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const connected = store?.metaConnection?.status === "ACTIVE";
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ReviewFilter>("ALL");
  const [reviewAdId, setReviewAdId] = useState<string | null>(null);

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
    return (
      <div className="feature-page v1-meta-hierarchy">
        <PageHeader eyebrow="Advertising · mapping evidence" title="Meta Mapping Review" description="Review and confirm how synced Meta ads relate to Shopify products, variants, and collections." />
        <StatePanel eyebrow="META REQUIRED" title="Connect Meta Ads before reviewing mappings." description="Stride only reviews ads from the Meta accounts selected for this store." action={<Link className="primary-button" href="/app/integrations">Open Connections</Link>} />
      </div>
    );
  }

  const needle = query.trim().toLowerCase();
  const rows = (mappings.data?.items ?? []).filter((ad) => {
    if (needle && !`${ad.name} ${ad.metaAdId} ${mappingTargetLabels(ad).join(" ")}`.toLowerCase().includes(needle)) return false;
    if (filter === "CONFIRMED") return mappingConfirmed(ad);
    if (filter === "NEEDS_REVIEW") return !mappingConfirmed(ad);
    if (filter === "UNKNOWN") return ad.targetScope === "UNKNOWN";
    return true;
  });
  const selected = mappings.data?.items.find((ad) => ad.metaAdId === reviewAdId) ?? null;
  const totalPages = mappings.data ? Math.max(1, Math.ceil(mappings.data.total / mappings.data.limit)) : 1;

  async function reloadMappings() {
    await Promise.all([summary.reload(), mappings.reload()]);
  }

  function changeFilter(next: ReviewFilter) {
    setFilter(next);
    setPage(1);
    setReviewAdId(null);
  }

  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow="Advertising · deterministic Shopify mapping"
        title="Meta Mapping Review"
        description="Confirm resolver output or replace it with merchant-owned Shopify targets. Confirmed mappings are preserved across automatic resolver reruns."
        actions={<><Link className="secondary-button" href="/app/ads">Advertising overview</Link><button className="secondary-button" type="button" onClick={() => void reloadMappings()}>Refresh</button></>}
      />

      {summary.error ? <StatePanel tone="error" title="Mapping summary could not be loaded." description={summary.error} action={<button className="secondary-button" type="button" onClick={() => void summary.reload()}>Retry summary</button>} /> : null}

      {summary.data ? (
        <section className="v1-kpi-grid">
          <AnalyticsKpi label="Selected Meta ads" value={formatNumber(summary.data.totalAds)} detail="Only selected ad accounts" />
          <AnalyticsKpi label="Exact product / variant" value={formatNumber(exactTargetCount(summary.data.scopes))} detail="Product, option, or variant scope" />
          <AnalyticsKpi label="Collection" value={formatNumber(summary.data.scopes.COLLECTION ?? 0)} detail="Current Shopify collection target" />
          <AnalyticsKpi label="Multi-product" value={formatNumber(summary.data.scopes.MULTI_PRODUCT ?? 0)} detail="Shared exposure stays unallocated" />
          <AnalyticsKpi label="Unknown" value={formatNumber(summary.data.scopes.UNKNOWN ?? 0)} detail="No deterministic target yet" />
        </section>
      ) : summary.loading ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div> : null}

      {summary.data ? (
        <section className="v1-context-bar">
          <div className="v1-context-main"><SourceBadge source="MAPPED" /><strong>Merchant confirmation is durable evidence</strong><span>{formatNumber(summary.data.merchantConfirmedMappings)} product mappings · {formatNumber(summary.data.merchantConfirmedCollectionMappings)} collection mappings confirmed</span></div>
          <div className="v1-context-caveat"><span>Automatic resolver output never overrides a current merchant confirmation.</span></div>
        </section>
      ) : null}

      <section className="v1-data-surface">
        <div className="v1-data-toolbar">
          <div><span>Synced Meta ads</span><h2>Mapping queue</h2></div>
          <label className="v1-search"><span aria-hidden="true">⌕</span><input aria-label="Search mappings on this page" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); setReviewAdId(null); }} placeholder="Search this page" /></label>
        </div>

        <div className="inventory-filter-row px-4 py-3" aria-label="Mapping review filters">
          <button className={filter === "ALL" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeFilter("ALL")}>All</button>
          <button className={filter === "NEEDS_REVIEW" ? "filter-chip active warn" : "filter-chip"} type="button" onClick={() => changeFilter("NEEDS_REVIEW")}>Needs review</button>
          <button className={filter === "CONFIRMED" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeFilter("CONFIRMED")}>Merchant confirmed</button>
          <button className={filter === "UNKNOWN" ? "filter-chip active danger" : "filter-chip"} type="button" onClick={() => changeFilter("UNKNOWN")}>Unknown</button>
        </div>

        {mappings.error ? <StatePanel tone="error" title="Meta mappings could not be loaded." description={mappings.error} action={<button className="secondary-button" type="button" onClick={() => void mappings.reload()}>Retry mappings</button>} />
          : mappings.loading ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
          : rows.length ? (
            <div className="table-wrap">
              <table className="v1-analytics-table">
                <thead><tr><th>Ad / creative</th><th>Scope</th><th>Shopify target</th><th>Evidence source</th><th>Merchant review</th><th /></tr></thead>
                <tbody>{rows.map((ad) => {
                  const confirmed = mappingConfirmed(ad);
                  const sources = mappingSources(ad);
                  const labels = mappingTargetLabels(ad);
                  const image = ad.creative?.thumbnailUrl ?? undefined;
                  return (
                    <tr key={ad.metaAdId}>
                      <td><div className="v1-creative-cell"><div className="v1-creative-thumb" style={image ? { backgroundImage: `url(${image})` } : undefined}>{!image ? "M" : null}</div><div className="v1-table-primary"><strong>{ad.name}</strong><span>{ad.creative?.title ?? ad.metaAdId}</span></div></div></td>
                      <td><StatusBadge status={ad.targetScope} tone={scopeTone(ad.targetScope)} /></td>
                      <td><div className="v1-table-primary"><strong>{labels[0] ?? scopeFallback(ad.targetScope)}</strong><span>{labels.length > 1 ? `+${labels.length - 1} more targets` : mappingTargetDetail(ad)}</span></div></td>
                      <td>{sources.length ? sources.map(titleCase).join(", ") : "No mapping source"}</td>
                      <td>{confirmed ? <StatusBadge status="MERCHANT CONFIRMED" tone="good" /> : <StatusBadge status={hasCurrentMapping(ad) ? "REVIEWABLE" : "NEEDS MANUAL TARGET"} tone={hasCurrentMapping(ad) ? "warn" : "danger"} />}</td>
                      <td><button className="row-action" type="button" onClick={() => setReviewAdId(ad.metaAdId)}>Review ↗</button></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          ) : <StatePanel title="No mappings match this page." description={query || filter !== "ALL" ? "Clear the current-page search or review filter, or move to another page." : "Sync Meta hierarchy and run mapping resolution before reviewing ads."} />}

        {mappings.data ? (
          <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(rows.length)} shown · {formatNumber(mappings.data.total)} ads · page {mappings.data.page} of {totalPages}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => { setPage((value) => value - 1); setReviewAdId(null); }}>Previous</button><button className="secondary-button" type="button" disabled={page >= totalPages} onClick={() => { setPage((value) => value + 1); setReviewAdId(null); }}>Next</button></div></div>
        ) : null}
      </section>

      {selected ? (
        <MappingReviewPanel
          key={selected.metaAdId}
          storeId={store.id}
          ad={selected}
          canManage={canManage}
          onClose={() => setReviewAdId(null)}
          onChanged={reloadMappings}
        />
      ) : null}
    </div>
  );
}

function MappingReviewPanel({
  storeId,
  ad,
  canManage,
  onClose,
  onChanged,
}: {
  storeId: string;
  ad: MetaMappingAd;
  canManage: boolean;
  onClose(): void;
  onChanged(): Promise<void>;
}) {
  const suggestions = useApiResource(
    `meta-mapping-suggestions:${storeId}:${ad.metaAdId}`,
    () => getMetaAdMappingSuggestions(storeId, ad.metaAdId),
  );
  const [productPage, setProductPage] = useState(1);
  const [collectionPage, setCollectionPage] = useState(1);
  const products = useApiResource(
    canManage ? `meta-mapping-products:${storeId}:${productPage}` : null,
    () => getProductAnalytics(storeId, { days: 30, page: productPage, limit: TARGET_PAGE_SIZE }),
  );
  const collections = useApiResource(
    canManage ? `meta-mapping-collections:${storeId}:${collectionPage}` : null,
    () => getCollectionAnalytics(storeId, { days: 30, page: collectionPage, limit: TARGET_PAGE_SIZE }),
  );
  const [manualMode, setManualMode] = useState<ManualMode>(ad.collectionMappings.length ? "COLLECTION" : "PRODUCT");
  const [productId, setProductId] = useState("");
  const [variantId, setVariantId] = useState("");
  const productDetail = useApiResource(
    canManage && productId ? `meta-mapping-product-detail:${storeId}:${productId}` : null,
    () => getProductAnalyticsDetail(storeId, productId, { days: 30 }),
  );
  const [productTargets, setProductTargets] = useState<ManualProductTarget[]>(() =>
    ad.productMappings.map((mapping) => ({
      productId: mapping.product.id,
      productTitle: mapping.product.title,
      variantId: mapping.variant?.id ?? null,
      variantTitle: mapping.variant?.title ?? null,
    })),
  );
  const [collectionIds, setCollectionIds] = useState<string[]>(() => ad.collectionMappings.map((mapping) => mapping.collection.id));
  const [busy, setBusy] = useState<"confirm" | "product" | "collection" | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const confirmed = mappingConfirmed(ad);
  const productTotalPages = products.data?.pagination.totalPages ?? 1;
  const collectionTotalPages = collections.data?.pagination.totalPages ?? 1;

  async function confirmCurrent() {
    if (!canManage || !hasCurrentMapping(ad)) return;
    setBusy("confirm");
    setMutationError(null);
    setNotice(null);
    try {
      await confirmMetaAdMapping(storeId, ad.metaAdId);
      setNotice("Current mapping is now merchant-confirmed and will be preserved across automatic resolver reruns.");
      await Promise.all([onChanged(), suggestions.reload()]);
    } catch (error) {
      setMutationError(errorMessage(error, "Current mapping could not be confirmed"));
    } finally {
      setBusy(null);
    }
  }

  function addProductTarget() {
    if (!productId) return;
    const product = products.data?.items.find((item) => item.product.id === productId)?.product;
    if (!product) return;
    const variant = variantId ? productDetail.data?.product.variants.find((item) => item.id === variantId) ?? null : null;
    const next: ManualProductTarget = {
      productId,
      productTitle: product.title,
      variantId: variant?.id ?? null,
      variantTitle: variant?.displayName ?? variant?.title ?? null,
    };
    setProductTargets((current) => {
      if (current.some((item) => item.productId === next.productId && item.variantId === next.variantId)) return current;
      return [...current, next].slice(0, 20);
    });
  }

  async function saveProductTargets() {
    if (!canManage || productTargets.length === 0) return;
    setBusy("product");
    setMutationError(null);
    setNotice(null);
    try {
      await replaceMetaAdProductMappings(
        storeId,
        ad.metaAdId,
        productTargets.map((target) => ({
          productId: target.productId,
          variantId: target.variantId,
          granularity: target.variantId ? "VARIANT" : "PRODUCT",
        })),
      );
      setNotice("Manual Shopify product targets saved as merchant-confirmed evidence.");
      await Promise.all([onChanged(), suggestions.reload()]);
    } catch (error) {
      setMutationError(errorMessage(error, "Manual product mapping could not be saved"));
    } finally {
      setBusy(null);
    }
  }

  async function saveCollectionTargets() {
    if (!canManage || collectionIds.length === 0) return;
    setBusy("collection");
    setMutationError(null);
    setNotice(null);
    try {
      await replaceMetaAdCollectionMappings(storeId, ad.metaAdId, collectionIds);
      setNotice("Manual Shopify collection targets saved as merchant-confirmed evidence.");
      await Promise.all([onChanged(), suggestions.reload()]);
    } catch (error) {
      setMutationError(errorMessage(error, "Manual collection mapping could not be saved"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="v1-data-surface">
      <div className="v1-data-toolbar">
        <div><span>Merchant review · {ad.metaAdId}</span><h2>{ad.name}</h2></div>
        <button className="secondary-button" type="button" onClick={onClose}>Close review</button>
      </div>

      <div className="grid gap-4 p-4 xl:grid-cols-[1.15fr_.85fr]">
        <div className="grid gap-4">
          <article className="surface-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-60">Current resolver output</span><h3 className="mt-1 text-lg font-semibold">{titleCase(ad.targetScope)} target</h3></div><div className="flex flex-wrap gap-2"><StatusBadge status={ad.targetScope} tone={scopeTone(ad.targetScope)} /><StatusBadge status={confirmed ? "MERCHANT CONFIRMED" : "AUTOMATIC EVIDENCE"} tone={confirmed ? "good" : "info"} /></div></div>
            <div className="mt-4 v1-evidence-list">
              <div><strong>Review state</strong><span>{confirmed ? "Merchant confirmed" : hasCurrentMapping(ad) ? "Automatic mapping available" : "Manual target required"}</span></div>
              <div><strong>Targets</strong><span>{mappingTargetLabels(ad).join(" · ") || scopeFallback(ad.targetScope)}</span></div>
              <div><strong>Sources</strong><span>{mappingSources(ad).map(titleCase).join(", ") || "No active target mapping source"}</span></div>
              <div><strong>Resolver evidence</strong><span>{evidenceSummary(ad.targetScopeEvidence)}</span></div>
            </div>
            {canManage && hasCurrentMapping(ad) && !confirmed ? <button className="primary-button mt-4" type="button" disabled={busy !== null} onClick={() => void confirmCurrent()}>{busy === "confirm" ? "Confirming…" : "Confirm current mapping"}</button> : null}
            {confirmed ? <p className="mt-4 text-sm opacity-70">This mapping is merchant-owned evidence. Resolver syncs preserve it until you explicitly replace it.</p> : null}
          </article>

          <article className="surface-card p-5">
            <div className="flex items-center justify-between gap-3"><div><span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-60">Resolver inspection</span><h3 className="mt-1 text-lg font-semibold">Suggestions & evidence</h3></div><SourceBadge source="MAPPED" /></div>
            {suggestions.loading && !suggestions.data ? <div className="surface-loading">Reading mapping suggestions…</div> : null}
            {suggestions.error ? <StatePanel tone="error" title="Mapping suggestions could not be loaded." description={suggestions.error} action={<button className="secondary-button" type="button" onClick={() => void suggestions.reload()}>Retry</button>} /> : null}
            {suggestions.data ? (
              <div className="mt-4 grid gap-3">
                <div className="v1-evidence-list">
                  <div><strong>Current resolver scope</strong><span>{titleCase(suggestions.data.currentScope)}</span></div>
                  <div><strong>Deterministic mappings</strong><span>{formatNumber(suggestions.data.deterministicMappings?.length ?? 0)}</span></div>
                  <div><strong>Text-only suggestions</strong><span>{formatNumber(suggestions.data.suggestions.length)} · suggestions are never auto-applied</span></div>
                  <div><strong>Evidence</strong><span>{evidenceSummary(suggestions.data.evidence)}</span></div>
                </div>
                {suggestions.data.suggestions.length ? <div className="grid gap-2">{suggestions.data.suggestions.map((suggestion) => <div className="rounded-xl border border-[var(--v3-border)] p-3 text-sm" key={`${suggestion.productId}:${suggestion.productTitle}`}><div className="flex items-center justify-between gap-3"><strong>{suggestion.productTitle}</strong><StatusBadge status="MANUAL REVIEW" tone="warn" /></div><span className="mt-1 block opacity-65">Creative-text suggestion · manual review required</span></div>)}</div> : null}
              </div>
            ) : null}
          </article>
        </div>

        <aside className="surface-card p-5">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-60">Manual override</span>
          <h3 className="mt-1 text-lg font-semibold">Replace the active target</h3>
          <p className="mt-2 text-sm opacity-70">A manual save closes the previous active mapping and creates merchant-confirmed evidence. It does not mutate the Meta ad itself.</p>

          {!canManage ? <StatePanel eyebrow="READ ONLY" title="Only store Owners/Admins can replace mappings." description="You can still inspect the current resolver output and evidence." /> : (
            <>
              <div className="inventory-filter-row mt-4" aria-label="Manual mapping target type">
                <button className={manualMode === "PRODUCT" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setManualMode("PRODUCT")}>Products / variants</button>
                <button className={manualMode === "COLLECTION" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setManualMode("COLLECTION")}>Collections</button>
              </div>

              {mutationError ? <StatePanel tone="error" title="Mapping was not changed." description={mutationError} /> : null}
              {notice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Merchant mapping</span><strong>{notice}</strong></div></div> : null}

              {manualMode === "PRODUCT" ? (
                <div className="mt-4 grid gap-3">
                  <label className="grid gap-1 text-sm"><span className="font-medium">Shopify product · page {productPage} of {productTotalPages}</span><select value={productId} onChange={(event) => { setProductId(event.target.value); setVariantId(""); }}><option value="">Choose a product from this page</option>{products.data?.items.map((item) => <option key={item.product.id} value={item.product.id}>{item.product.title}</option>)}</select></label>
                  <TargetPickerPagination label="products" page={productPage} total={products.data?.pagination.total ?? 0} totalPages={productTotalPages} onPage={(next) => { setProductPage(next); setProductId(""); setVariantId(""); }} />
                  {products.loading ? <div className="surface-loading">Loading Shopify products…</div> : null}
                  {products.error ? <StatePanel tone="error" title="Products could not be loaded." description={products.error} action={<button className="secondary-button" type="button" onClick={() => void products.reload()}>Retry products</button>} /> : null}
                  {productId ? <label className="grid gap-1 text-sm"><span className="font-medium">Granularity</span><select value={variantId} onChange={(event) => setVariantId(event.target.value)}><option value="">Entire product</option>{productDetail.data?.product.variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.displayName ?? variant.title}{variant.sku ? ` · ${variant.sku}` : ""}</option>)}</select></label> : null}
                  <button className="secondary-button" type="button" disabled={!productId || productDetail.loading || productTargets.length >= 20} onClick={addProductTarget}>Add target</button>
                  {productTargets.length ? <div className="grid gap-2">{productTargets.map((target, index) => <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--v3-border)] px-3 py-2 text-sm" key={`${target.productId}:${target.variantId ?? "product"}`}><div><strong>{target.productTitle}</strong><span className="ml-2 opacity-65">{target.variantTitle ?? "Entire product"}</span></div><button className="row-action" type="button" onClick={() => setProductTargets((current) => current.filter((_, targetIndex) => targetIndex !== index))}>Remove</button></div>)}</div> : <span className="text-sm opacity-65">Add one or more products/variants. Product-option rules can still be confirmed when the resolver already found them; manual option-rule authoring is not exposed here yet.</span>}
                  <button className="primary-button" type="button" disabled={!productTargets.length || busy !== null} onClick={() => void saveProductTargets()}>{busy === "product" ? "Saving targets…" : "Save merchant-confirmed product mapping"}</button>
                </div>
              ) : (
                <div className="mt-4 grid gap-3">
                  {collections.loading ? <div className="surface-loading">Loading Shopify collections…</div> : null}
                  {collections.error ? <StatePanel tone="error" title="Collections could not be loaded." description={collections.error} action={<button className="secondary-button" type="button" onClick={() => void collections.reload()}>Retry collections</button>} /> : null}
                  <div className="max-h-80 space-y-2 overflow-y-auto">{collections.data?.items.map((item) => <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--v3-border)] px-3 py-2.5 text-sm" key={item.collection.id}><input type="checkbox" checked={collectionIds.includes(item.collection.id)} onChange={(event) => setCollectionIds((current) => event.target.checked ? [...new Set([...current, item.collection.id])].slice(0, 20) : current.filter((id) => id !== item.collection.id))} /><span><strong className="block">{item.collection.title}</strong><small className="opacity-65">{item.collection.productCount} current products</small></span></label>)}</div>
                  <TargetPickerPagination label="collections" page={collectionPage} total={collections.data?.pagination.total ?? 0} totalPages={collectionTotalPages} onPage={setCollectionPage} />
                  <span className="text-xs opacity-65">Selected collections stay selected while you browse catalog pages.</span>
                  <button className="primary-button" type="button" disabled={!collectionIds.length || busy !== null} onClick={() => void saveCollectionTargets()}>{busy === "collection" ? "Saving collections…" : "Save merchant-confirmed collection mapping"}</button>
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </section>
  );
}

function TargetPickerPagination({ label, page, total, totalPages, onPage }: { label: string; page: number; total: number; totalPages: number; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 text-xs opacity-75"><span>{formatNumber(total)} {label} · page {page} of {Math.max(1, totalPages)}</span><div className="flex gap-2"><button className="row-action" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="row-action" type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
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
  return `${count} active mapping${count === 1 ? "" : "s"}`;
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

function evidenceSummary(value: unknown) {
  if (!value || typeof value !== "object") return "No structured evidence returned";
  const entries = Object.entries(value as Record<string, unknown>).filter(([key]) => !isMerchantScoreKey(key)).slice(0, 5);
  if (!entries.length) return "No structured evidence returned";
  return entries.map(([key, child]) => `${titleCase(key)}: ${evidenceValue(child)}`).join(" · ");
}

function isMerchantScoreKey(key: string) {
  const normalized = key.replaceAll("_", "").toLowerCase();
  return normalized.includes("confidence") || normalized.includes("evidencequality") || normalized.endsWith("score");
}

function evidenceValue(value: unknown) {
  if (value == null) return "—";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return `${value.length} item${value.length === 1 ? "" : "s"}`;
  return "structured evidence";
}
