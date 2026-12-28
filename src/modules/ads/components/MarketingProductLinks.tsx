"use client";

import { useState } from "react";
import {
  getProductAnalyticsDetail,
  getUnifiedPaidEntities,
  unifiedListKey,
} from "@/modules/analytics/analytics.api";
import type {
  UnifiedPaidEntityItem,
  Pagination,
  UnifiedAnalyticsListQuery,
} from "@/modules/analytics/unified-analytics.types";
import { providerStoreApi } from "@/modules/advertising/advertising.api";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { storeApi } from "@/shared/lib/store-api";
import { errorMessage } from "@/shared/lib/error-message";
import {
  adProductLinks,
  ChannelBadge,
  MarketingAdMedia,
  MarketingHeader,
  MarketingPagination,
  MarketingSearch,
  MarketingState,
  marketingListRequest,
  marketingStyles as s,
  useMarketingScope,
  type MarketingScope,
} from "./MarketingWorkspace";

type CatalogProduct = { id: string; title: string; imageUrl: string | null };

export function MarketingProductLinks() {
  const scope = useMarketingScope();
  const storeId = scope.store?.id;
  const rawState = scope.params.get("linkState");
  const linkState =
    rawState === "NEEDS_REVIEW" || rawState === "LINKED" ? rawState : "ALL";
  const query: UnifiedAnalyticsListQuery = {
    ...marketingListRequest(scope),
    linkState,
  };
  const resource = useApiResource(
    storeId ? `unified-ads:${storeId}:${unifiedListKey(query)}` : null,
    ({ fresh }) => getUnifiedPaidEntities(storeId!, "ads", query, { fresh }),
  );
  const items = resource.data?.items ?? [];
  const selected =
    items.find((item) => item.entity.id === scope.params.get("ad")) ?? items[0];
  if (!scope.store) return null;
  return (
    <div className={`feature-page ${s.page}`}>
      <MarketingHeader
        scope={scope}
        title="Link ads to products"
        description="Tell Metrico which Shopify products each ad promotes."
        refresh={() => void resource.reload()}
        busy={resource.loading}
      />
      <MarketingSearch scope={scope} placeholder="Find an ad">
        <select
          aria-label="Product link filter"
          value={linkState}
          onChange={(event) =>
            scope.update({ linkState: event.target.value, ad: undefined })
          }
        >
          <option value="ALL">All ads</option>
          <option value="NEEDS_REVIEW">Needs review</option>
          <option value="LINKED">Linked ads</option>
        </select>
      </MarketingSearch>
      <MarketingState resource={resource} title="Product links" />
      {items.length ? (
        <div className={s.mappingLayout}>
          <section className={s.mappingQueue} aria-label="Ad review queue">
            <h2>
              {linkState === "NEEDS_REVIEW"
                ? "Needs review"
                : linkState === "LINKED"
                  ? "Linked ads"
                  : "Your ads"}{" "}
              · {resource.data?.pagination.total}
            </h2>
            {items.map((item) => (
              <button
                className={s.queueButton}
                key={item.entity.id}
                type="button"
                aria-pressed={selected?.entity.id === item.entity.id}
                onClick={() => scope.update({ ad: item.entity.id })}
              >
                <MarketingAdMedia item={item} compact />
                <span>
                  <strong>{item.entity.name}</strong>
                  <small>{item.entity.account.name}</small>
                  <small>
                    {(
                      item.entity.metadata.confirmedTarget as
                        { targetType?: string } | undefined
                    )?.targetType === "LANDING_PAGE"
                      ? "Landing page confirmed"
                      : adProductLinks(item).length > 1
                        ? `${adProductLinks(item).length} products linked`
                        : adProductLinks(item).length
                          ? "Product linked"
                          : "Needs ad target"}
                  </small>
                </span>
              </button>
            ))}
          </section>
          {selected ? (
            <ProductLinkEditor
              key={`${storeId}:${scope.mode}:${selected.entity.id}`}
              item={selected}
              scope={scope}
              onSaved={resource.reload}
              next={() =>
                scope.update({
                  ad: items[(items.indexOf(selected) + 1) % items.length]
                    ?.entity.id,
                })
              }
            />
          ) : null}
        </div>
      ) : resource.data ? (
        <StatePanel
          title={
            linkState === "NEEDS_REVIEW"
              ? "No product links need review in this view."
              : "No ads match this view."
          }
          description="Try another channel, reporting period or search."
        />
      ) : null}
      {resource.data ? (
        <MarketingPagination
          data={resource.data.pagination}
          scope={scope}
          busy={resource.loading}
        />
      ) : null}
      <p className={s.note}>
        Product links describe what an ad promotes. Shared product spend is kept
        separate instead of being guessed across products.
      </p>
    </div>
  );
}

export function ProductLinkEditor({
  item,
  scope,
  onSaved,
  next,
  compact = false,
}: {
  item: UnifiedPaidEntityItem;
  scope: MarketingScope;
  onSaved(): Promise<unknown>;
  next(): void;
  compact?: boolean;
}) {
  const current = adProductLinks(item);
  const confirmed = item.entity.metadata.confirmedTarget as
    { targetType?: string; landingPageUrl?: string } | undefined;
  const [targetType, setTargetType] = useState(
    confirmed?.targetType ??
      (current.length > 1 ? "MULTI_PRODUCT" : "SINGLE_PRODUCT"),
  );
  const [selection, setSelection] = useState(
    current.map((link) => ({
      productId: link.productId,
      variantId: link.variantId,
      title: link.title,
    })),
  );
  const [landingPageUrl, setLandingPageUrl] = useState(
    confirmed?.landingPageUrl ??
      (typeof item.entity.metadata.landingPageUrl === "string"
        ? item.entity.metadata.landingPageUrl
        : ""),
  );
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const storeId = scope.store!.id;
  const products = useApiResource(
    targetType !== "LANDING_PAGE"
      ? `marketing-catalog:${storeId}:${page}:${submittedSearch}`
      : null,
    () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: "12",
        search: submittedSearch,
      });
      return storeApi<{ items: CatalogProduct[]; pagination: Pagination }>(
        storeId,
        `/analytics/products/catalog?${params}`,
      );
    },
  );
  const productId = selection[0]?.productId;
  const detail = useApiResource(
    targetType === "SINGLE_PRODUCT" && productId
      ? `marketing-link-product:${storeId}:${productId}`
      : null,
    () => getProductAnalyticsDetail(storeId, productId!, { days: 30 }),
  );
  const canManage =
    scope.store?.role === "OWNER" || scope.store?.role === "ADMIN";
  const canSave =
    scope.mode === "live" &&
    canManage &&
    item.entity.account.provider === "TIKTOK";
  function selectProduct(product: CatalogProduct) {
    setError(null);
    setNotice(null);
    const link = {
      productId: product.id,
      variantId: null,
      title: product.title,
    };
    if (targetType === "SINGLE_PRODUCT") setSelection([link]);
    else
      setSelection((items) =>
        items.some((item) => item.productId === product.id)
          ? items.filter((item) => item.productId !== product.id)
          : items.length < 50
            ? [...items, link]
            : items,
      );
  }
  const valid =
    targetType === "LANDING_PAGE"
      ? /^https?:\/\//i.test(landingPageUrl.trim())
      : targetType === "MULTI_PRODUCT"
        ? selection.length >= 2
        : selection.length === 1;
  async function save() {
    if (!canSave || !valid || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const target =
        targetType === "LANDING_PAGE"
          ? { targetType, landingPageUrl: landingPageUrl.trim() }
          : {
              targetType,
              products: selection.map(({ productId, variantId }) => ({
                productId,
                variantId: targetType === "SINGLE_PRODUCT" ? variantId : null,
              })),
            };
      await providerStoreApi(
        storeId,
        "tiktok",
        `/mappings/ads/${encodeURIComponent(item.entity.providerEntityId)}`,
        { method: "PUT", body: JSON.stringify(target) },
      );
      await onSaved();
      setNotice("Destination saved.");
    } catch (cause) {
      setError(errorMessage(cause, "The ad target could not be saved."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={s.detail} aria-label="Review product link">
      {!compact ? (
        <div className={s.reviewPreview}>
          <MarketingAdMedia item={item} />
          <div className={s.detailHeader}>
            <h2>{item.entity.name}</h2>
            <ChannelBadge provider={item.entity.account.provider} />
            <p className={s.note}>{item.entity.campaign?.name}</p>
          </div>
        </div>
      ) : null}
      <h3>What does this ad promote?</h3>
      <div className={s.targetTypes} role="group" aria-label="Ad target type">
        {[
          ["SINGLE_PRODUCT", "One product"],
          ["MULTI_PRODUCT", "Multiple products"],
          ["LANDING_PAGE", "Landing page"],
        ].map(([value, label]) => (
          <button
            type="button"
            key={value}
            aria-pressed={targetType === value}
            onClick={() => {
              setTargetType(value!);
              setNotice(null);
              setError(null);
              if (value === "SINGLE_PRODUCT")
                setSelection((items) => items.slice(0, 1));
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {targetType === "LANDING_PAGE" ? (
        <label className={s.targetUrl}>
          Page URL
          <input
            aria-label="Ad landing page URL"
            type="url"
            placeholder="https://your-store.com/pages/new-collection"
            maxLength={2048}
            value={landingPageUrl}
            onChange={(event) => setLandingPageUrl(event.target.value)}
          />
          <span className={s.note}>
            This organizes reporting; it does not edit the ad.
          </span>
        </label>
      ) : (
        <>
          <p className={s.note}>
            {targetType === "MULTI_PRODUCT"
              ? "Select 2–50 Shopify products. "
              : "Select the product shown in this ad. You can optionally choose a variant."}
          </p>
          {selection.length ? (
            <div className={s.selectedProducts} aria-label="Selected products">
              {selection.map((link) => (
                <button
                  type="button"
                  key={link.productId}
                  onClick={() =>
                    setSelection((items) =>
                      items.filter((item) => item.productId !== link.productId),
                    )
                  }
                >
                  {link.title}
                  <span aria-label={`Remove ${link.title}`}> ×</span>
                </button>
              ))}
            </div>
          ) : null}
          <form
            className={s.productSearch}
            onSubmit={(event) => {
              event.preventDefault();
              setSubmittedSearch(search.trim());
              setPage(1);
            }}
          >
            <input
              aria-label="Search your Shopify products"
              placeholder="Search your Shopify products"
              type="search"
              maxLength={150}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <button className="secondary-button" type="submit">
              Search
            </button>
          </form>
          <MarketingState resource={products} title="Shopify products" />
          <div className={s.productOptions} aria-label="Shopify products">
            {products.data?.items.map((product) => (
              <label className={s.productOption} key={product.id}>
                <ProductIdentity
                  productId={product.id}
                  title={product.title}
                  imageUrl={product.imageUrl}
                />
                <input
                  type={targetType === "MULTI_PRODUCT" ? "checkbox" : "radio"}
                  name={`product-${item.entity.id}`}
                  checked={selection.some(
                    (link) => link.productId === product.id,
                  )}
                  onChange={() => selectProduct(product)}
                  aria-label={product.title}
                />
              </label>
            ))}
          </div>
          {products.data && !products.data.items.length ? (
            <p className={s.note}>No products match this search.</p>
          ) : null}
          {products.data && products.data.pagination.totalPages > 1 ? (
            <div className={s.pagination}>
              <span>
                Products · page {page} of {products.data.pagination.totalPages}
              </span>
              <div>
                <button
                  className="secondary-button"
                  disabled={page <= 1 || products.loading}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Previous products
                </button>
                <button
                  className="secondary-button"
                  disabled={
                    page >= products.data.pagination.totalPages ||
                    products.loading
                  }
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next products
                </button>
              </div>
            </div>
          ) : null}
          {targetType === "SINGLE_PRODUCT" && productId ? (
            <label className={s.targetUrl}>
              Variant
              <select
                aria-label="Product variant"
                value={selection[0]?.variantId ?? ""}
                onChange={(event) =>
                  setSelection((items) =>
                    items.map((link) => ({
                      ...link,
                      variantId: event.target.value || null,
                    })),
                  )
                }
              >
                <option value="">All variants</option>
                {detail.data?.product.variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.title}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </>
      )}
      {error ? <p role="alert">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      <div className={s.actions}>
        <button className="secondary-button" onClick={next} disabled={busy}>
          {compact ? "Cancel" : "Next ad"}
        </button>
        <button
          className="primary-button"
          onClick={() => void save()}
          disabled={!canSave || !valid || busy}
        >
          {busy ? "Saving…" : "Save destination"}
        </button>
      </div>
      {!canSave ? (
        <p className={s.note}>
          {scope.mode === "demo"
            ? "Demo data cannot be changed. Switch to Real data to save ad targets."
            : !canManage
              ? "Only store owners and admins can change ad targets."
              : "Target editing is unavailable for this channel."}
        </p>
      ) : null}
    </section>
  );
}
