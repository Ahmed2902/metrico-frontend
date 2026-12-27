"use client";

import { useEffect, useState } from "react";
import { Card, EmptyState, ProductImage, LoadingState } from "@/shared/design-system";
import { CoverageBar, LineIcon, MetricCard, RankedList, type Metric } from "@/shared/design-system/kit";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { guardMoney } from "@/shared/lib/money-access";
import { useBillingAccess } from "@/modules/billing/BillingAccess";
import { getUnifiedProductAds } from "@/modules/analytics/analytics.api";
import type { UnifiedProductAdsItem } from "@/modules/analytics/unified-analytics.types";
import { getAdsProductSales, type AdsProductSales } from "@/modules/ads/ads-read.api";
import { getProductList, type ProductList } from "../products-list.api";
import { fixedByCost, reasonText } from "../unknown-reason";
import { deliveryText } from "../product-delivery.model";
import { AdStockRow } from "./AdStockRow";
import "./products-board.css";

/* The top of Products on real data, the same two cards the sample data shows: net sales from products with how many products have a cost, and the top products.
   The ranking is the server's. A product whose net sales are not known stays Unknown, and the total is only a number when every product's is. */

const metric = (value: number | null, knownValue: number | null): Metric => ({ value, knownValue, state: value === null ? "UNKNOWN" : "MEASURED", previous: null, change: null, goodWhen: "up", series: null, share: null, sources: ["SHOPIFY"], coverage: null });

const PARTS = [["matched", "matched", "Matched to a campaign"], ["mismatched", "mismatched", "Campaign does not match"], ["no-tag", "noTag", "No campaign tag"], ["not-known", "notKnown", "Cannot tell"]] as const;
const unknown = <span className="mx-unknown" data-value-state="unknown">Unknown</span>;

/* Net Shopify sales of orders the pixel credits to a paid ad (AHM-317): did the campaign advertise the product that was bought? A campaign with no product linked to it is "Cannot tell",
   not a mismatch. The amounts are the server's; a missing one is Unknown, never 0. */
function AdSalesSplit({ sales, error }: { sales: AdsProductSales | null; error: string | null }) {
  const fmt = guardMoney((n: number) => `${sales?.currency ?? ""} ${Math.round(n).toLocaleString("en-US")}`);
  if (error) return <p className="mx-note" role="status" data-testid="ad-sales-error">{error}</p>;
  if (!sales) return <LoadingState lines={2} compact />;
  return (
    <>
      <ul className="mx-plain mx-adsplit">
        {PARTS.map(([part, key, label]) => <li key={part} data-part={part}><span>{label}</span>{sales.totals[key] === null ? unknown : <strong>{fmt(sales.totals[key])}</strong>}</li>)}
      </ul>
      {sales.items.length ? (
        <RankedList
          ariaLabel="Sales from ads by product" format={fmt} topN={5}
          items={sales.items.map((i) => ({ key: i.product.id, name: i.product.title, label: i.product.title, metric: metric(i.sales, i.sales), detail: i.matched !== null ? `${fmt(i.matched)} from campaigns that advertise it` : undefined }))}
        />
      ) : <p className="mx-note" style={{ margin: 0 }}>{sales.state === "UNKNOWN" ? "No order in these dates has a visit Metrico can trace yet." : "No sale in these dates came from a paid ad."}</p>}
      {sales.state === "PARTIAL" ? <p className="mx-note" style={{ margin: 0 }} data-testid="ad-sales-coverage">Based on {sales.orders.withEvidence.toLocaleString("en-US")} of {sales.orders.total.toLocaleString("en-US")} orders: the others have no visit to trace.</p> : null}
      {sales.linesWithoutSales > 0 ? <p className="mx-note" style={{ margin: 0 }}>{sales.linesWithoutSales.toLocaleString("en-US")} order {sales.linesWithoutSales === 1 ? "line has" : "lines have"} no net sales figure yet and {sales.linesWithoutSales === 1 ? "is" : "are"} left out.</p> : null}
    </>
  );
}

export function LiveProductsSummary({ storeId, currency, onOpen }: { storeId: string; currency: string; onOpen: (productId: string) => void }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<ProductList | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getProductList(storeId, { from: filters.from, to: filters.to, sort: "REVENUE" })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the top products."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to]);
  const access = useBillingAccess();
  const [ads, setAds] = useState<UnifiedProductAdsItem[] | null>(null);
  const [adsError, setAdsError] = useState<string | null>(null);
  const [sales, setSales] = useState<AdsProductSales | null>(null);
  const [salesError, setSalesError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setAds(null); setAdsError(null); setSales(null); setSalesError(null);
    // Ad-level reads are Pro: on another plan this is said in words and nothing is asked of the server; while the plan is not known yet, it waits.
    if (access.entitled("productAds") === false) { setAdsError("Product × Ads is included in Pro."); setSalesError("Product × Ads is included in Pro."); return; }
    if (access.entitled("productAds") !== true) return;
    getAdsProductSales(storeId, { from: filters.from, to: filters.to })
      .then((d) => { if (!cancelled) setSales(d); })
      .catch((e: unknown) => { if (!cancelled) setSalesError(e instanceof Error ? e.message : "Could not load sales from ads."); });
    getUnifiedProductAds(storeId, { from: filters.from, to: filters.to, limit: 50 })
      .then((d) => { if (!cancelled) setAds(d.items); })
      .catch((e: unknown) => { if (!cancelled) setAdsError(e instanceof Error ? e.message : "Could not load the ad figures."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, access.entitled("productAds")]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <EmptyState title="Could not load the top products" description={error} />;
  if (!data) return <LoadingState lines={2} compact />;
  const fmt = guardMoney((n: number) => `${data.currency || currency} ${Math.round(n).toLocaleString("en-US")}`);
  const items = data.items;
  const known = items.reduce((t, i) => t + (i.current.netProductRevenue ?? 0), 0);
  const allKnown = items.length > 0 && items.every((i) => i.current.netProductRevenue !== null);
  // The server's total covers every product. An older server sends none, so the rows are added, and only when all of them are known.
  const net = data.totals ? data.totals.netProductRevenue : allKnown ? known : null;
  // A product that sold nothing, is being recalculated or could not be read says nothing about having a cost.
  const judged = items.filter((i) => i.current.cogs !== null || i.current.soldUnits > 0).filter((i) => i.current.cogs !== null || !reasonText(i.current.unknownReasons?.cogs) || fixedByCost(i.current.unknownReasons?.cogs));
  const withCost = judged.filter((i) => i.current.cogs !== null).length;
  return (
    <div className="mx-prod-top" data-testid="products-summary-live">
      <div className="mx-card mx-prod-sales" data-testid="products-net-sales">
        <MetricCard icon={<LineIcon name="bag" />} label="Net sales from products" metric={metric(net, net)} format={fmt} money comparison={false} unknownReason={reasonText(data.totals?.reason, data.totals?.unknownRevenueLines) ?? undefined} />
        {judged.length || !items.length ? <CoverageBar coverage={{ known: withCost, total: judged.length }} noun="products have a cost" /> : null}
        {data.revenueBasis === "DELIVERED" ? <p className="mx-note" style={{ margin: 0 }}>Delivered orders only.{deliveryText(data.totals?.current?.delivery) ? ` Units: ${deliveryText(data.totals?.current?.delivery)}` : ""}</p> : null}
      </div>
      <Card title="Top products" money>
        <div data-testid="products-top">
          <RankedList
            ariaLabel="Top products by net sales" format={fmt} topN={5} onSelect={onOpen}
            items={items.map((i) => ({ key: i.product.id, name: i.product.title, label: i.product.title, metric: metric(i.current.netProductRevenue, i.current.netProductRevenue), detail: i.current.netProductRevenue === null ? reasonText(i.current.unknownReasons?.netProductRevenue, i.current.unknownRevenueLines) ?? undefined : undefined, leading: <ProductImage productId={i.product.id} title={i.product.title} src={i.product.imageUrl} size="sm" /> }))}
          />
        </div>
      </Card>
      <Card title="Sales from ads by product" money>
        <div data-testid="products-ad-sales">
          <AdSalesSplit sales={sales} error={salesError} />
          {adsError ? (adsError === salesError ? null : <p className="mx-note" role="status">{adsError}</p>) : !ads ? <LoadingState lines={2} compact /> : (
            <>
              <p className="mx-note" style={{ margin: "var(--mx-space-2) 0" }}>What the ad platforms report per product. These are the platforms&apos; numbers, not Shopify sales.</p>
              <RankedList
                ariaLabel="Sales reported by the ad platforms, by product" format={fmt} topN={3}
                items={[...ads].sort((a, b) => (b.current.advertising.providerConversionValue ?? -1) - (a.current.advertising.providerConversionValue ?? -1))
                  .map((i) => ({ key: i.product.id, name: i.product.title, label: i.product.title, metric: metric(i.current.advertising.providerConversionValue, i.current.advertising.providerConversionValue) }))}
              />
            </>
          )}
        </div>
      </Card>
      <Card title="Stock on advertised products">
        {adsError ? <p className="mx-note" role="status">{adsError}</p> : !ads ? <LoadingState lines={2} compact /> : (
          <ul className="mx-plain mx-adstock" data-testid="products-ad-stock" aria-label="Advertised products by days of cover">
            {ads.filter((i) => (i.current.advertising.spend ?? 0) > 0).sort((a, b) => (b.current.advertising.spend ?? 0) - (a.current.advertising.spend ?? 0)).slice(0, 5).map((i) => (
              <AdStockRow
                key={i.product.id} id={i.product.id} title={i.product.title} src={items.find((p) => p.product.id === i.product.id)?.product.imageUrl} onOpen={onOpen}
                spend={i.current.advertising.spend === null ? "ad spend Unknown" : `${fmt(i.current.advertising.spend)} ad spend`}
                cover={i.current.inventory.daysCover === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : `${Math.round(i.current.inventory.daysCover)} days`}
              />
            ))}
          </ul>
        )}
        {ads && ads.every((i) => (i.current.advertising.spend ?? 0) <= 0) ? <p className="mx-note" style={{ margin: 0 }} data-testid="no-advertised-products">No ad spend is mapped to a product in these dates.</p> : null}
      </Card>
    </div>
  );
}
