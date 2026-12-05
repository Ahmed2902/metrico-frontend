"use client";
import { useBillingAccess } from "@/modules/billing/BillingAccess";
import Link from "next/link";
import {
  getProductAnalyticsDetail,
  getProductInventoryHistory,
  getUnifiedProductAdsDetail,
} from "@/modules/analytics/analytics.api";
import type { CommerceSnapshot } from "@/modules/analytics/commerce-analysis.types";
import { getPixelBehaviorProduct } from "@/modules/pixel/pixel.api";
import { getShopifyProductSales } from "@/modules/shopify/shopify.api";
import { useSession } from "@/modules/session/SessionProvider";
import { getProductMedia } from "../product-media.api";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import {
  WorkspacePage,
  MetricStrip,
  ReportPanel,
  ReportGrid,
  useReportPeriod,
} from "@/shared/components/merchant/Workspace";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { MerchantBars } from "@/shared/components/analytics/MerchantCharts";
import { Delta } from "@/shared/components/analytics/Delta";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import { ProductThumbnail } from "@/shared/components/ui/ProductThumbnail";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { formatMoney, formatNumber } from "@/shared/lib/format";
export function ProductDetailScreen({ productId }: { productId: string }) {
  const { advertising } = useBillingAccess();
  const { store } = useSession();
  const report = useReportPeriod();
  const id = store?.id;
  const product = useApiResource(
    id ? `product-detail:${id}:${productId}:${report.key}` : null,
    () => getProductAnalyticsDetail(id!, productId, report.range),
  );
  const variantSales = useApiResource(
    id ? `product-variant-sales:${id}:${productId}:${report.key}` : null,
    () => getShopifyProductSales(id!, productId, report.range),
  );
  const media = useApiResource(
    id ? `product-media:${id}:${productId}` : null,
    () => getProductMedia(id!, [productId]),
  );
  const history = useApiResource(
    id ? `product-stock:${id}:${productId}:${report.key}` : null,
    () => getProductInventoryHistory(id!, productId, report.range),
  );
  const behavior = useApiResource(
    id && store?.pixelInstallation?.status === "ACTIVE"
      ? `product-conversion:${id}:${productId}:${report.key}`
      : null,
    () => getPixelBehaviorProduct(id!, productId, report.range),
  );
  const paid = useApiResource(
    id && advertising ? `product-paid:${id}:${productId}:${report.key}` : null,
    () => getUnifiedProductAdsDetail(id!, productId, report.range),
  );
  const commerce = useStoreResource<CommerceSnapshot>(
    id
      ? `/commerce/snapshot?${new URLSearchParams({ from: report.range.from!, to: report.range.to! })}`
      : null,
  );
  if (!store) return null;
  const d = product.data;
  if (!d)
    return (
      <WorkspacePage title="Product" actions={report.control}>
        <StatePanel
          title={
            product.loading
              ? "Loading product…"
              : "Product could not be loaded."
          }
          tone={product.error ? "error" : undefined}
          action={<button onClick={() => void product.reload()}>Retry</button>}
        />
      </WorkspacePage>
    );
  const p = d.product;
  const money = (v: number | string | null | undefined) =>
    v == null ? "—" : formatMoney(v, d.currency);
  const behaviorData = behavior.data?.current;
  const pairs = (commerce.data?.pairs ?? []).filter(
    (pair) => pair.a === productId || pair.b === productId,
  );
  const ads = paid.data?.mapping.evidence ?? [];
  const variantById = new Map(
    (variantSales.data?.variants ?? [])
      .filter((v) => v.variantId)
      .map((v) => [v.variantId!, v]),
  );
  const productCommerce = commerce.data?.products.find(
    (p) => p.id === productId,
  );
  return (
    <WorkspacePage title={p.title} actions={report.control}>
      <div className="report-breadcrumb">
        <Link href="/app/products/classic">Products</Link> / {p.title}
      </div>
      <div className="report-product-header">
        <ProductThumbnail
          title={p.title}
          src={media.data?.items[0]?.imageUrl}
        />
        <div>
          <StatusBadge status={p.status} />
          <p className="report-note">
            {p.vendor}
            {p.productType ? ` · ${p.productType}` : ""}
          </p>
        </div>
      </div>
      <MetricStrip
        items={[
          {
            label: "Net product sales",
            value: money(d.current.netProductRevenue),
            detail: <Delta compact value={d.change.netProductRevenue} />,
          },
          {
            label: "Units sold",
            value: formatNumber(d.current.netUnits),
            tone: "info",
          },
          { label: "Orders", value: formatNumber(d.current.orderCount) },
          {
            label: "In stock",
            value: p.tracksInventory
              ? formatNumber(p.totalInventory)
              : "Untracked",
          },
          { label: "Refunds", value: money(d.current.refunds), tone: "danger" },
        ]}
      />
      <ReportGrid className="report-grid-wide">
        <ReportPanel title="Net sales over time">
          <div className="report-body">
            <SimpleLineChart
              height={220}
              labels={d.daily.map((day) => day.date)}
              series={[
                {
                  key: "sales",
                  label: "Net product sales",
                  values: d.daily.map((day) => day.netProductRevenue),
                  tone: "commerce",
                  format: (v) => money(v),
                },
              ]}
            />
          </div>
        </ReportPanel>
        <ReportPanel title="Product details">
          <dl className="report-facts">
            <div>
              <dt>Price</dt>
              <dd>
                {p.variants.length === 1
                  ? money(p.variants[0]!.price)
                  : p.variants.length
                    ? `${money(Math.min(...p.variants.map((v) => Number(v.price))))}–${money(Math.max(...p.variants.map((v) => Number(v.price))))}`
                    : "—"}
              </dd>
            </div>
            <div>
              <dt>Variants</dt>
              <dd>{p.variants.length}</dd>
            </div>
            <div>
              <dt>Collections</dt>
              <dd>{p.collections.map((c) => c.title).join(", ") || "—"}</dd>
            </div>
            <div>
              <dt>Tags</dt>
              <dd>{p.tags.join(", ") || "—"}</dd>
            </div>
            <div>
              <dt>Contribution before ads</dt>
              <dd>{money(d.current.contributionBeforeAds)}</dd>
            </div>
            <div>
              <dt>Discounts</dt>
              <dd>
                {productCommerce
                  ? money(productCommerce.current.discounts)
                  : "—"}
              </dd>
            </div>
            <div>
              <dt>Product costs</dt>
              <dd>{money(d.current.cogs)}</dd>
            </div>
          </dl>
        </ReportPanel>
      </ReportGrid>
      <ReportPanel title="Variants">
        <div className="report-table-wrap">
          <table className="report-table">
            <thead>
              <tr>
                <th>Variant</th>
                <th>SKU</th>
                <th>Price</th>
                <th>Compare-at price</th>
                <th>Net sales</th>
                <th>Units sold</th>
                <th>Stock</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {p.variants.map((v) => (
                <tr key={v.id}>
                  <td>{v.displayName ?? v.title}</td>
                  <td>{v.sku ?? "—"}</td>
                  <td>{money(v.price)}</td>
                  <td>{money(v.compareAtPrice)}</td>
                  <td>
                    {variantById.has(v.id)
                      ? formatMoney(
                          variantById.get(v.id)!.netSales,
                          variantSales.data?.currencyCode ?? d.currency,
                        )
                      : "—"}
                  </td>
                  <td>
                    {variantById.has(v.id)
                      ? formatNumber(variantById.get(v.id)!.currentUnits)
                      : "—"}
                  </td>
                  <td>
                    {p.tracksInventory
                      ? formatNumber(v.inventoryQuantity)
                      : "Untracked"}
                  </td>
                  <td>
                    <StatusBadge
                      status={v.availableForSale ? "AVAILABLE" : "UNAVAILABLE"}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ReportPanel>
      <ReportGrid>
        {behaviorData ? (
          <MerchantBars
            title="Storefront activity"
            note="Visits with each shopping action"
            points={[
              {
                label: "Product viewed",
                value: behaviorData.productViewSessions,
              },
              { label: "Added to cart", value: behaviorData.addToCartSessions },
              {
                label: "Checkout started",
                value: behaviorData.checkoutStartSessions,
              },
              {
                label: "Purchased",
                value: behaviorData.linkedPurchaseSessions,
              },
            ]}
          />
        ) : (
          <ReportPanel title="Storefront activity">
            <p className="report-empty">
              {behavior.error
                ? "Product activity could not be loaded."
                : behavior.loading
                  ? "Loading visits…"
                  : "No product visits available."}
            </p>
          </ReportPanel>
        )}
        {advertising ? (
        <ReportPanel title="Advertising for this product">
          {paid.error ? (
            <p className="report-error">
              Advertising could not be loaded.{" "}
              <button onClick={() => void paid.reload()}>Retry</button>
            </p>
          ) : (
            <>
              <dl className="report-facts">
                <div>
                  <dt>Ad spend ({paid.data?.currency ?? d.currency})</dt>
                  <dd>
                    {paid.data?.current.advertising.spend == null
                      ? "—"
                      : formatMoney(
                          paid.data.current.advertising.spend,
                          paid.data.currency,
                        )}
                  </dd>
                </div>
                <div>
                  <dt>Channel-reported sales</dt>
                  <dd>
                    {paid.data?.current.advertising.providerConversionValue ==
                    null
                      ? "—"
                      : formatMoney(
                          paid.data.current.advertising.providerConversionValue,
                          paid.data.currency,
                        )}
                  </dd>
                </div>
              </dl>
              <div className="report-table-wrap">
                <table className="report-table">
                  <thead>
                    <tr>
                      <th>Ad</th>
                      <th>Campaign</th>
                      <th>Promotes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ads.map((ad, index) => (
                      <tr key={`${ad.ad.id}:${index}`}>
                        <td>
                          <Link href={`/app/ads/ads/${ad.ad.id}`}>
                            {ad.ad.name}
                          </Link>
                        </td>
                        <td>{ad.campaign?.name ?? "—"}</td>
                        <td>
                          {ad.mappingType === "SHARED"
                            ? "Multiple products"
                            : "This product"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!ads.length ? (
                  <p className="report-empty">
                    {paid.loading
                      ? "Loading ads…"
                      : "No linked ads for this product."}
                  </p>
                ) : null}
              </div>
            </>
          )}
        </ReportPanel>
        ) : null}
      </ReportGrid>
      <ReportGrid>
        <ReportPanel title="Often bought with">
          <div className="report-pairs">
            {pairs.map((pair) => (
              <div className="report-pair" key={`${pair.a}:${pair.b}`}>
                <ProductIdentity
                  productId={pair.a === productId ? pair.b : pair.a}
                  title={pair.a === productId ? pair.bTitle : pair.aTitle}
                />
                <strong>{pair.orders} shared orders</strong>
              </div>
            ))}
            {!pairs.length ? (
              <p className="report-empty">
                No product pairs in these orders yet.
              </p>
            ) : null}
          </div>
        </ReportPanel>
        <ReportPanel title="Stock history">
          {history.data?.points.length ? (
            <div className="report-body">
              <SimpleLineChart
                height={160}
                labels={history.data.points.map((p) => p.date)}
                series={[
                  {
                    key: "stock",
                    label: "Available stock",
                    values: history.data.points.map((p) => p.available),
                    tone: "info",
                  },
                ]}
              />
            </div>
          ) : (
            <p className="report-empty">
              {history.loading
                ? "Loading stock history…"
                : history.error
                  ? "Stock history could not be loaded."
                  : "No stock history in this period."}
            </p>
          )}
        </ReportPanel>
      </ReportGrid>
    </WorkspacePage>
  );
}
