"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  getCollectionAnalytics,
  getProductAnalytics,
  getProductAnalyticsDetail,
} from "@/modules/analytics/analytics.api";
import {
  confirmMetaAdMapping,
  getMetaAdMapping,
  getMetaAdMappingSuggestions,
  replaceMetaAdCollectionMappings,
  replaceMetaAdProductMappings,
} from "@/modules/advertising/meta-mapping.api";
import type { MetaMappingAd, MetaMappingScope } from "@/modules/advertising/meta-mapping.types";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { formatNumber, titleCase } from "@/shared/lib/format";

const TARGET_PAGE_SIZE = 100;
type ManualMode = "PRODUCT" | "COLLECTION";
type ManualProductTarget = {
  productId: string;
  productTitle: string;
  variantId: string | null;
  variantTitle: string | null;
};

export function MetaMappingAdReviewScreen({ adId }: { adId: string }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const connected = store?.metaConnection?.status === "ACTIVE";
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const mapping = useApiResource(
    storeId && connected ? `meta-mapping-ad:${storeId}:${adId}` : null,
    () => getMetaAdMapping(storeId!, adId),
  );
  const suggestions = useApiResource(
    storeId && connected ? `meta-mapping-suggestions:${storeId}:${adId}` : null,
    () => getMetaAdMappingSuggestions(storeId!, adId),
  );
  const [productPage, setProductPage] = useState(1);
  const [collectionPage, setCollectionPage] = useState(1);
  const products = useApiResource(
    storeId && connected && canManage ? `meta-mapping-products:${storeId}:${productPage}` : null,
    () => getProductAnalytics(storeId!, { days: 30, page: productPage, limit: TARGET_PAGE_SIZE }),
  );
  const collections = useApiResource(
    storeId && connected && canManage ? `meta-mapping-collections:${storeId}:${collectionPage}` : null,
    () => getCollectionAnalytics(storeId!, { days: 30, page: collectionPage, limit: TARGET_PAGE_SIZE }),
  );
  const [manualMode, setManualMode] = useState<ManualMode>("PRODUCT");
  const [productId, setProductId] = useState("");
  const [variantId, setVariantId] = useState("");
  const productDetail = useApiResource(
    storeId && connected && canManage && productId ? `meta-mapping-product-detail:${storeId}:${productId}` : null,
    () => getProductAnalyticsDetail(storeId!, productId, { days: 30 }),
  );
  const [productTargets, setProductTargets] = useState<ManualProductTarget[]>([]);
  const [collectionIds, setCollectionIds] = useState<string[]>([]);
  const [busy, setBusy] = useState<"confirm" | "product" | "collection" | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const ad = mapping.data;
    if (!ad) return;
    setProductTargets(ad.productMappings.map((item) => ({
      productId: item.product.id,
      productTitle: item.product.title,
      variantId: item.variant?.id ?? null,
      variantTitle: item.variant?.title ?? null,
    })));
    setCollectionIds(ad.collectionMappings.map((item) => item.collection.id));
    setManualMode(ad.collectionMappings.length ? "COLLECTION" : "PRODUCT");
    setProductId("");
    setVariantId("");
  }, [mapping.data]);

  if (!store) return null;

  if (!connected) {
    return (
      <div className="feature-page">
        <PageHeader eyebrow="Mappings" title="Review mapping" description="Connect Meta Ads before reviewing what an ad promotes." actions={<Link className="secondary-button" href="/app/mappings">Back to mappings</Link>} />
        <StatePanel eyebrow="META REQUIRED" title="Meta Ads is not connected." description="Stride needs the selected Meta account before it can connect ads to Shopify products or collections." action={<Link className="primary-button" href="/app/integrations">Open Connections</Link>} />
      </div>
    );
  }

  if (mapping.loading && !mapping.data) {
    return (
      <div className="feature-page">
        <PageHeader eyebrow="Mappings" title="Review mapping" description="Loading the Shopify target Stride currently associates with this ad." actions={<Link className="secondary-button" href="/app/mappings">Back to mappings</Link>} />
        <StatePanel title="Loading this ad’s mapping…" />
      </div>
    );
  }

  if (mapping.error || !mapping.data) {
    return (
      <div className="feature-page">
        <PageHeader eyebrow="Mappings" title="Review mapping" description="Review or correct the Shopify target for a Meta ad." actions={<Link className="secondary-button" href="/app/mappings">Back to mappings</Link>} />
        <StatePanel tone="error" title="This ad mapping could not be loaded." description={mapping.error ?? "No mapping response was returned."} action={<button className="secondary-button" type="button" onClick={() => void mapping.reload()}>Retry</button>} />
      </div>
    );
  }

  const ad = mapping.data;
  const confirmed = mappingConfirmed(ad);
  const productTotalPages = products.data?.pagination.totalPages ?? 1;
  const collectionTotalPages = collections.data?.pagination.totalPages ?? 1;

  async function reloadEvidence() {
    await Promise.all([mapping.reload(), suggestions.reload()]);
  }

  async function confirmCurrent() {
    if (!storeId || !canManage || !hasCurrentMapping(ad)) return;
    setBusy("confirm");
    setMutationError(null);
    setNotice(null);
    try {
      await confirmMetaAdMapping(storeId, ad.metaAdId);
      setNotice("Confirmed. Stride will preserve this target across automatic mapping reruns.");
      await reloadEvidence();
    } catch (error) {
      setMutationError(errorMessage(error, "The current mapping could not be confirmed."));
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
    setProductTargets((current) => current.some((item) => item.productId === next.productId && item.variantId === next.variantId) ? current : [...current, next].slice(0, 20));
  }

  async function saveProducts() {
    if (!storeId || !canManage || !productTargets.length) return;
    setBusy("product");
    setMutationError(null);
    setNotice(null);
    try {
      await replaceMetaAdProductMappings(storeId, ad.metaAdId, productTargets.map((target) => ({
        productId: target.productId,
        variantId: target.variantId,
        granularity: target.variantId ? "VARIANT" : "PRODUCT",
      })));
      setNotice("Saved. Your Shopify product selection is now merchant-confirmed evidence.");
      await reloadEvidence();
    } catch (error) {
      setMutationError(errorMessage(error, "The Shopify product target could not be saved."));
    } finally {
      setBusy(null);
    }
  }

  async function saveCollections() {
    if (!storeId || !canManage || !collectionIds.length) return;
    setBusy("collection");
    setMutationError(null);
    setNotice(null);
    try {
      await replaceMetaAdCollectionMappings(storeId, ad.metaAdId, collectionIds);
      setNotice("Saved. Your Shopify collection selection is now merchant-confirmed evidence.");
      await reloadEvidence();
    } catch (error) {
      setMutationError(errorMessage(error, "The Shopify collection target could not be saved."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Mappings · merchant review"
        title={ad.name}
        description="Confirm what Stride believes this ad promotes, or replace it with the Shopify target you know is correct. Your correction becomes durable merchant-confirmed evidence; it does not edit the Meta ad."
        actions={<><Link className="secondary-button" href="/app/mappings">Back to mappings</Link><Link className="secondary-button" href="/app/ads/ads">Advertising</Link><button className="secondary-button" type="button" disabled={mapping.loading || suggestions.loading} onClick={() => void reloadEvidence()}>Refresh evidence</button></>}
      />

      <section className="stride-v2-mapping-health" aria-label="Current mapping status">
        <div><span>Current target</span><strong>{titleCase(ad.targetScope)}</strong><small>{mappingTargetLabels(ad).join(" · ") || scopeFallback(ad.targetScope)}</small></div>
        <div><span>Review state</span><strong>{confirmed ? "Confirmed" : hasCurrentMapping(ad) ? "Reviewable" : "Needs target"}</strong><small>{confirmed ? "Merchant-confirmed" : "Automatic evidence"}</small></div>
        <div><span>Product targets</span><strong>{formatNumber(ad.productMappings.length)}</strong><small>{ad.productMappings.length ? "Shopify products / variants linked" : "No product target"}</small></div>
        <div><span>Collection targets</span><strong>{formatNumber(ad.collectionMappings.length)}</strong><small>{ad.collectionMappings.length ? "Shopify collections linked" : "No collection target"}</small></div>
      </section>

      {mutationError ? <StatePanel tone="error" title="Mapping was not changed." description={mutationError} /> : null}
      {notice ? <StatePanel tone="success" eyebrow="MERCHANT MAPPING" title={notice} /> : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>What Stride currently believes</span><h2>{titleCase(ad.targetScope)} target</h2></div><StatusBadge status={confirmed ? "MERCHANT CONFIRMED" : "AUTOMATIC"} tone={confirmed ? "good" : "info"} /></div>
          <div className="v1-evidence-list p-4">
            <div><strong>Shopify target</strong><span>{mappingTargetLabels(ad).join(" · ") || scopeFallback(ad.targetScope)}</span></div>
            <div><strong>Evidence source</strong><span>{mappingSources(ad).map(titleCase).join(", ") || "No active target mapping source"}</span></div>
            <div><strong>Evidence</strong><span>{evidenceSummary(ad.targetScopeEvidence)}</span></div>
            <div><strong>Merchant control</strong><span>{confirmed ? "Your confirmed target wins over automatic matching until you replace it." : "You can confirm this match or choose a different Shopify target."}</span></div>
          </div>
          {canManage && hasCurrentMapping(ad) && !confirmed ? <div className="p-4 pt-0"><button className="primary-button" type="button" disabled={busy !== null} onClick={() => void confirmCurrent()}>{busy === "confirm" ? "Confirming…" : "Confirm this target"}</button></div> : null}
        </section>

        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Why Stride matched it</span><h2>Evidence & possible matches</h2></div><StatusBadge status={suggestions.loading ? "LOADING" : suggestions.error ? "UNAVAILABLE" : "READY"} tone={suggestions.error ? "warn" : "neutral"} /></div>
          {suggestions.error ? <StatePanel tone="error" title="Mapping evidence could not be loaded." description={suggestions.error} action={<button className="secondary-button" type="button" onClick={() => void suggestions.reload()}>Retry</button>} /> : null}
          {suggestions.data ? <div className="grid gap-3 p-4">
            <div className="v1-evidence-list">
              <div><strong>Current target type</strong><span>{titleCase(suggestions.data.currentScope)}</span></div>
              <div><strong>Strong deterministic matches</strong><span>{formatNumber(suggestions.data.deterministicMappings?.length ?? 0)}</span></div>
              <div><strong>Possible text matches</strong><span>{formatNumber(suggestions.data.suggestions.length)} · never applied without review</span></div>
              <div><strong>Evidence summary</strong><span>{evidenceSummary(suggestions.data.evidence)}</span></div>
            </div>
            {suggestions.data.suggestions.length ? <div className="grid gap-2">{suggestions.data.suggestions.map((item) => <div className="surface-card p-3 text-sm" key={`${item.productId}:${item.productTitle}`}><div className="flex items-center justify-between gap-3"><strong>{item.productTitle}</strong><StatusBadge status="MANUAL REVIEW" tone="warn" /></div><small className="mt-1 block opacity-70">Creative-text match · review before using</small></div>)}</div> : null}
          </div> : suggestions.loading ? <StatePanel title="Reading mapping evidence…" /> : null}
        </section>
      </div>

      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Merchant correction</span><h2>Choose what this ad promotes</h2></div><StatusBadge status={canManage ? "EDITABLE" : "READ ONLY"} tone={canManage ? "info" : "neutral"} /></div>
        {!canManage ? <StatePanel eyebrow="READ ONLY" title="Only store Owners/Admins can change mappings." description="You can still inspect the current target and evidence." /> : <div className="grid gap-4 p-4">
          <p className="m-0 max-w-3xl text-sm opacity-75">Saving a correction makes your selection merchant-confirmed evidence. Stride preserves it across automatic mapping reruns. This changes Stride’s understanding only; it does not change the Meta campaign, ad set, creative, budget or delivery.</p>
          <div className="inventory-filter-row" aria-label="Mapping target type">
            <button className={manualMode === "PRODUCT" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setManualMode("PRODUCT")}>Products / variants</button>
            <button className={manualMode === "COLLECTION" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setManualMode("COLLECTION")}>Shopify collections</button>
          </div>

          {manualMode === "PRODUCT" ? <div className="grid max-w-4xl gap-3">
            <label className="grid gap-1 text-sm"><span className="font-medium">Shopify product · page {productPage} of {productTotalPages}</span><select value={productId} onChange={(event) => { setProductId(event.target.value); setVariantId(""); }}><option value="">Choose a product</option>{products.data?.items.map((item) => <option key={item.product.id} value={item.product.id}>{item.product.title}</option>)}</select></label>
            <TargetPickerPagination label="products" page={productPage} total={products.data?.pagination.total ?? 0} totalPages={productTotalPages} onPage={(next) => { setProductPage(next); setProductId(""); setVariantId(""); }} />
            {products.error ? <StatePanel tone="error" title="Shopify products could not be loaded." description={products.error} action={<button className="secondary-button" type="button" onClick={() => void products.reload()}>Retry</button>} /> : null}
            {productId ? <label className="grid gap-1 text-sm"><span className="font-medium">Target level</span><select value={variantId} onChange={(event) => setVariantId(event.target.value)}><option value="">Entire product</option>{productDetail.data?.product.variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.displayName ?? variant.title}{variant.sku ? ` · ${variant.sku}` : ""}</option>)}</select></label> : null}
            <div><button className="secondary-button" type="button" disabled={!productId || productDetail.loading || productTargets.length >= 20} onClick={addProductTarget}>Add target</button></div>
            {productTargets.length ? <div className="grid gap-2">{productTargets.map((target, index) => <div className="surface-card flex items-center justify-between gap-3 px-3 py-2 text-sm" key={`${target.productId}:${target.variantId ?? "product"}`}><div><strong>{target.productTitle}</strong><span className="ml-2 opacity-70">{target.variantTitle ?? "Entire product"}</span></div><button className="row-action" type="button" onClick={() => setProductTargets((current) => current.filter((_, targetIndex) => targetIndex !== index))}>Remove</button></div>)}</div> : <span className="text-sm opacity-70">Add the product or variant this ad actually promotes.</span>}
            <div><button className="primary-button" type="button" disabled={!productTargets.length || busy !== null} onClick={() => void saveProducts()}>{busy === "product" ? "Saving…" : "Save product mapping"}</button></div>
          </div> : <div className="grid max-w-4xl gap-3">
            {collections.error ? <StatePanel tone="error" title="Shopify collections could not be loaded." description={collections.error} action={<button className="secondary-button" type="button" onClick={() => void collections.reload()}>Retry</button>} /> : null}
            <div className="grid max-h-80 gap-2 overflow-y-auto">{collections.data?.items.map((item) => <label className="surface-card flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm" key={item.collection.id}><input type="checkbox" checked={collectionIds.includes(item.collection.id)} onChange={(event) => setCollectionIds((current) => event.target.checked ? [...new Set([...current, item.collection.id])].slice(0, 20) : current.filter((id) => id !== item.collection.id))} /><span><strong className="block">{item.collection.title}</strong><small className="opacity-70">{item.collection.productCount} current products</small></span></label>)}</div>
            <TargetPickerPagination label="collections" page={collectionPage} total={collections.data?.pagination.total ?? 0} totalPages={collectionTotalPages} onPage={setCollectionPage} />
            <small className="opacity-70">Selections stay selected while you browse Shopify collection pages.</small>
            <div><button className="primary-button" type="button" disabled={!collectionIds.length || busy !== null} onClick={() => void saveCollections()}>{busy === "collection" ? "Saving…" : "Save collection mapping"}</button></div>
          </div>}
        </div>}
      </section>
    </div>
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
function mappingSources(ad: MetaMappingAd) {
  return [...new Set([...ad.productMappings, ...ad.collectionMappings].map((mapping) => mapping.source))];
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
