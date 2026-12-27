"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, DsPageHeader, EmptyState } from "@/shared/design-system";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { carryFilters } from "@/shared/filters/shared-filters";
import { useSearchParams } from "next/navigation";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { guardMoney } from "@/shared/lib/money-access";
import { getProductList, type ProductListItem } from "../products-list.api";
import { ADVICE_TEXT } from "./LiveProductsBoard";
import { LiveProductDrawer } from "./LiveProductDrawer";
import { DeliveryUnits } from "./DeliveredBasis";
import { NOTHING_DELIVERED, nothingDelivered } from "../product-delivery.model";
import { UnknownBreakEven, UnknownFigure } from "./UnknownFigure";
import "./product-page.css";
import "@/modules/reports/components/report-layout.css";

/* One page for one product: how it sold in the range, what is in stock and for how long, what to do next (the server's advice), and then everything the product has on its own: cost per unit, the
   campaigns driving it with their spend and return, the variants. The top card comes from the products list row; the rest is the same read the old side panel used. Unknown stays Unknown. */
const pct1 = (n: number) => `${Number(n.toFixed(1))}%`;
const n0 = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
const unknown = (why?: string) => <span className="mx-unknown" data-value-state="unknown" title={why}>Unknown</span>;

export function ProductPageScreen({ productId }: { productId: string }) {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const params = useSearchParams();
  const back = carryFilters("/app/business?tab=products", params);
  if (!store) return null;
  if (source !== "live") {
    return (
      <div className="mx-page" data-testid="product-page">
        <Link className="mx-card-link" href={back}>← All products</Link>
        <EmptyState title="Product pages show your real store" description="This product page needs real data. Switch the data menu to Real data, or open a demo product from the list." action={<Link className="mx-card-link" href={back}>Back to products</Link>} />
      </div>
    );
  }
  return <LiveProductPage key={`${store.id}:${productId}`} storeId={store.id} productId={productId} currency={store.currencyCode ?? "EGP"} back={back} />;
}

function LiveProductPage({ storeId, productId, currency, back }: { storeId: string; productId: string; currency: string; back: string }) {
  const { filters } = useSharedFilters();
  const canMoney = useCanViewMoney();
  const [row, setRow] = useState<ProductListItem | null | undefined>(undefined);
  const [cur, setCur] = useState(currency);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let off = false;
    setRow(undefined); setError(null);
    getProductList(storeId, { from: filters.from, to: filters.to, limit: 100 }).then((d) => { if (!off) { setCur(d.currency || currency); setRow(d.items.find((i) => i.product.id === productId) ?? null); } }, (e: unknown) => { if (!off) setError(e instanceof Error ? e.message : "Could not load this product."); });
    return () => { off = true; };
  }, [storeId, productId, filters.from, filters.to, currency, n]);
  const money = guardMoney((x: number) => `${cur} ${Math.round(x).toLocaleString("en-US")}`);
  return (
    <div className="mx-page" data-testid="product-page">
      <Link className="mx-card-link" href={back}>← All products</Link>
      <DsPageHeader title={row?.product.title ?? "Product"} description="How this product sold, what is in stock, and what to do next." />
      <Card title="At a glance">
        <div data-testid="product-glance">
          {error ? <EmptyState title="Could not load this product's summary" description={error} action={<Button onClick={() => setN(n + 1)}>Try again</Button>} />
            : row === undefined ? <p className="mx-note" style={{ margin: 0 }}>Loading…</p>
            : row === null ? <p className="mx-note" style={{ margin: 0 }} data-testid="glance-not-listed">This product is not in the first 100 products of the list for these dates, so its summary is not shown here. Everything below is still read for it.</p>
            : (
              <div className="mx-product-glance">
                <div className="mx-rep-tile" data-testid="glance-sales"><span className="mx-rep-tile-label">{row.current.delivery ? "Net sales, delivered" : "Net sales"}</span><strong className="mx-rep-tile-value">{!canMoney ? "Not available for your role" : row.current.netProductRevenue === null ? <UnknownFigure reason={row.current.unknownReasons?.netProductRevenue} lines={row.current.unknownRevenueLines} /> : money(row.current.netProductRevenue)}</strong></div>
                <div className="mx-rep-tile" data-testid="glance-units"><span className="mx-rep-tile-label">Units sold</span><strong className="mx-rep-tile-value">{n0(row.current.soldUnits)}</strong><DeliveryUnits delivery={row.current.delivery} /></div>
                <div className="mx-rep-tile" data-testid="glance-margin"><span className="mx-rep-tile-label">Margin</span><strong className="mx-rep-tile-value">{!canMoney ? "Not available for your role" : row.current.marginPct === null ? (row.tags.includes("NO_SALES") ? <span title="No sales in this period">—</span> : nothingDelivered(row.current.delivery) ? <span title={NOTHING_DELIVERED}>—</span> : <UnknownFigure reason={row.current.unknownReasons?.marginPct} lines={row.current.unknownRevenueLines} note={row.current.netProductRevenue !== null} />) : pct1(row.current.marginPct)}</strong></div>
                <div className="mx-rep-tile" data-testid="glance-returns"><span className="mx-rep-tile-label">Return rate</span><strong className="mx-rep-tile-value">{row.returnRate.value === null ? (row.tags.includes("NO_SALES") ? <span title="No sales in this period">—</span> : unknown("Nothing sold")) : pct1(row.returnRate.value)}</strong></div>
                <div className="mx-rep-tile" data-testid="glance-stock"><span className="mx-rep-tile-label">In stock</span><strong className="mx-rep-tile-value">{row.stock.available === null ? unknown(row.stock.reason ?? undefined) : n0(row.stock.available)}</strong><span className="mx-note">{row.stock.daysOfCover !== null ? `About ${n0(row.stock.daysOfCover)} days of cover` : row.stock.available === null ? "" : "Days of cover not known"}</span></div>
                <div className="mx-rep-tile" data-testid="glance-next"><span className="mx-rep-tile-label">Next step</span><strong className="mx-rep-tile-value" style={{ fontSize: "1rem" }}>{row.advice ? <>{ADVICE_TEXT[row.advice]}</> : <span className="mx-note">Nothing to do</span>}</strong></div>
                {canMoney ? <div className="mx-rep-tile" data-testid="glance-breakeven"><span className="mx-rep-tile-label">Break-even ROAS</span><strong className="mx-rep-tile-value">{row.breakEvenRoas.value === null ? (row.tags.includes("NO_SALES") ? <span title="No sales in this period">—</span> : nothingDelivered(row.current.delivery) ? <span title={NOTHING_DELIVERED}>—</span> : <UnknownBreakEven reason={row.breakEvenRoas.reason} />) : `${row.breakEvenRoas.value.toFixed(2)}x`}</strong></div> : null}
              </div>
            )}
          {row && row.tags.length ? <p className="mx-note" style={{ margin: "var(--mx-space-3) 0 0" }}>{row.tags.map((t) => <Badge key={t} tone="neutral">{t.replace(/_/g, " ").toLowerCase()}</Badge>)}</p> : null}
        </div>
      </Card>
      <LiveProductDrawer storeId={storeId} productId={productId} currency={currency} onPlanningSaved={() => setN((v) => v + 1)} />
    </div>
  );
}
