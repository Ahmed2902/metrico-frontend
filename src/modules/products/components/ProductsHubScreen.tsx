"use client";

import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useState } from "react";
import { Badge, BarList, Button, Card, DataTable, DsPageHeader, Drawer, EmptyState, ResetEmbed, KpiTile, ProductImage, SourceLabel, StatusDot, Tabs, Value, type Column, LoadingState } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { MoneyGate } from "@/shared/components/MoneyGate";
import { StoreLeadTimes } from "./LeadTimes";
import { LiveInventory } from "./LiveInventory";
import { BuyingPlan } from "./BuyingPlan";
import { useDataSource } from "@/modules/demo-data/scenario";
import { LiveProductAds } from "./LiveProductAds";
import { ProOnly } from "@/modules/billing/components/ProOnly";
import { DemoServerProducts } from "./DemoServerProducts";
import { DemoServerProductDrawer } from "./DemoServerProductDrawer";
import { LiveProductPerformance } from "./LiveProductPerformance";
import { LiveProductDrawer } from "./LiveProductDrawer";
import { PriceChanges } from "./PriceChanges";
import { ProductExplorer, ProductsSummary } from "./ProductsBoard";
import { MARGIN_DEFINITION } from "../product-margin.model";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { ProductDetailData, ProductRow, ProductsData } from "@/modules/demo-data/types";
import { useSession } from "@/modules/session/SessionProvider";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { carryFilters } from "@/shared/filters/shared-filters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { egp } from "@/shared/lib/display-currency";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const days = (n: number) => `${Math.round(n)} days`;
const units = (n: number) => `${Math.round(n)} units`;
const TABS = ["performance", "inventory", "ads"] as const;
type TabId = (typeof TABS)[number];
/** Missing costs are fixed in Settings, under Costs. */
/** The old product views. They are sections of one page now; a link that still names one scrolls to it. */
export const PRODUCT_SECTION_ANCHOR: Record<string, string> = { performance: "products-performance", ads: "products-ads", "buying-plan": "products-buying-plan", inventory: "products-inventory", "price-changes": "products-price-changes", recommendations: "products-performance" };
export const ADD_COST_HREF = "/app/settings?tab=costs";

function AddCost() {
  return <Link className="mx-card-link" href={ADD_COST_HREF}>Add cost</Link>;
}

type LeadTimes = Record<string, { leadTimeDays: number; safetyBufferDays: number }>;
function useLeadTimes(storeId: string | undefined): [LeadTimes, (id: string, next: { leadTimeDays: number; safetyBufferDays: number }) => void] {
  const key = `metrico:lead-times:${storeId ?? "none"}`;
  const [map, setMap] = useState<LeadTimes>({});
  useEffect(() => { try { setMap(JSON.parse(window.sessionStorage.getItem(key) ?? "{}") as LeadTimes); } catch { setMap({}); } }, [key]);
  const set = useCallback((id: string, next: { leadTimeDays: number; safetyBufferDays: number }) => {
    setMap((current) => { const updated = { ...current, [id]: next }; try { window.sessionStorage.setItem(key, JSON.stringify(updated)); } catch { /* memory only */ } return updated; });
  }, [key]);
  return [map, set];
}

export function ProductsHubScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { store } = useSession();
  const { timeZone } = useSharedFilters();
  const [dataSource] = useDataSource(store?.id);
  const liveAds = !!store?.id;
  // Ad spend is the real Product × Ads data, so it exists only on real data. Performance is the first tab either way.
  const requested = params.get("view");
  const tab: TabId = (TABS as readonly string[]).includes(requested ?? "") && (requested !== "ads" || liveAds) ? (requested as TabId) : "performance";
  const productId = params.get("productId");
  const products = useAreaData<ProductsData>("products", (c, r) => c.products(r));
  const board = products.data?.board;
  const [leadTimes, setLeadTimes] = useLeadTimes(store?.id);
  const link = (href: string) => carryFilters(href, params);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) { if (v === null) next.delete(k); else next.set(k, v); }
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  // On real data a product has its own page; an older link that still carries a productId goes there too.
  const openProduct = (id: string) => router.push(link(`/app/business/products/${encodeURIComponent(id)}`));
  useEffect(() => { if (liveAds && store?.id && productId) router.replace(link(`/app/business/products/${encodeURIComponent(productId)}`)); }, [liveAds, store?.id, productId]); // eslint-disable-line react-hooks/exhaustive-deps
  const setTab = (id: string) => update({ view: id === "performance" ? null : id, productId: null });

  const rows: ProductRow[] = (products.data?.items ?? []).map((p) => {
    const edited = leadTimes[p.id];
    if (!edited) return p;
    // A merchant-edited lead time changes the reorder point, which stays an estimate.
    return { ...p, ...edited, reorderPoint: p.dailyUnits > 0 ? { kind: "estimated" as const, value: Math.ceil(p.dailyUnits * (edited.leadTimeDays + edited.safetyBufferDays)) } : p.reorderPoint };
  });

  const performance: Column<ProductRow>[] = [
    { key: "t", header: "Product", render: (p) => <span className="mx-pcell"><ProductImage productId={p.id} title={p.title} size="sm" /><button type="button" className="mx-link-button" onClick={() => update({ productId: p.id })}>{p.title}</button></span> },
    { key: "n", header: "Net revenue", align: "end", render: (p) => <Value state={p.netRevenue} format={egp} /> },
    { key: "u", header: "Units", align: "end", render: (p) => p.unitsSold },
    { key: "c", header: "COGS", align: "end", render: (p) => (p.cogs.kind === "unknown" ? <span><Value state={p.cogs} /> <AddCost /></span> : <Value state={p.cogs} format={egp} />) },
    { key: "k", header: "Contribution", align: "end", render: (p) => <Value state={p.contribution} format={egp} /> },
    // Margin before ads: contribution over net revenue. Unknown unless both are known, never 0.
    { key: "m", header: "Margin", align: "end", render: (p) => { const c = numberOf(p.contribution), r = numberOf(p.netRevenue); return c === null || r === null || r <= 0 ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : <span>{`${((c / r) * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`}</span>; } },
    { key: "a", header: "Mapped ad spend", align: "end", render: (p) => <Value state={p.mappedAdSpend} format={egp} /> },
    { key: "r", header: "Return rate", align: "end", render: (p) => <Value state={p.returnRate} format={pct} /> },
  ];
  const inventory: Column<ProductRow>[] = [
    { key: "t", header: "Product", render: (p) => <span className="mx-pcell"><ProductImage productId={p.id} title={p.title} size="sm" /><button type="button" className="mx-link-button" onClick={() => update({ productId: p.id })}>{p.title}</button></span> },
    { key: "s", header: "Stock on hand", align: "end", render: (p) => <Value state={p.stock} format={units} /> },
    { key: "d", header: "Days of cover", align: "end", render: (p) => <span className="mx-cover"><Value state={p.daysOfCover} format={days} />{"value" in p.daysOfCover && typeof p.daysOfCover.value === "number" ? <span className="mx-cover-bar" aria-hidden="true"><span data-level={p.daysOfCover.value < 14 ? "low" : p.daysOfCover.value < 30 ? "mid" : "ok"} style={{ inlineSize: `${Math.min(100, Math.round(((p.daysOfCover.value as number) / 60) * 100))}%` }} /></span> : null}</span> },
    { key: "o", header: "Stock-out date", align: "end", render: (p) => <Value state={p.stockOutDate} format={(d) => formatStoreDate(d, timeZone)} /> },
    { key: "p", header: "Reorder point", align: "end", render: (p) => <Value state={p.reorderPoint} format={units} /> },
    { key: "v", header: "Stock value", align: "end", render: (p) => (p.stockValue.kind === "unknown" && p.cogs.kind === "unknown" ? <span><Value state={p.stockValue} /> <AddCost /></span> : <Value state={p.stockValue} format={egp} />) },
    { key: "l", header: "Lead time + buffer", align: "end", render: (p) => `${p.leadTimeDays} + ${p.safetyBufferDays} days` },
  ];

  return (
    <div className="mx-page" data-testid="products-screen">
      <DsPageHeader title="Products" description="Performance, inventory and mapped ad spend for each product." preview={!liveAds} actions={<ScenarioSwitch live />} />
      {liveAds && store ? (
        <ResetEmbed>
        {/* Real data: one page. The stock numbers on top, the product table in the middle, the rest of the stock detail, and ad spend at the bottom. */}
        <LiveInventory
          key={store.id} storeId={store.id} role={store.role} timeZone={timeZone}
          middle={<Fragment key="middle"><section id="products-performance" aria-label="Product performance"><MoneyGate title="Product performance" what="Revenue, units, profit and return rate for each product, and what happened after each price change."><div className="mx-stack"><LiveProductPerformance key={store.id} storeId={store.id} currency={store.currencyCode} onOpen={openProduct} /><PriceChanges key={`prices:${store.id}`} storeId={store.id} onOpen={openProduct} /></div></MoneyGate></section><BuyingPlan demo={dataSource === "demo"} storeId={store.id} role={store.role} timeZone={timeZone} /></Fragment>}
          after={<section id="products-ads" aria-label="Ad spend by product" className="mx-stack"><h2 className="mx-section-title" style={{ margin: 0 }}>Ad spend by product</h2><MoneyGate title="Ad spend by product" what="Ad spend, revenue and contribution for each product, from the ads mapped to it."><ProOnly what="Product × Ads"><LiveProductAds key={store.id} storeId={store.id} currency={store.currencyCode} /></ProOnly></MoneyGate></section>}
        />
        </ResetEmbed>
      ) : !liveAds && products.error ? <EmptyState title="Could not load Products" description={products.error} /> : !liveAds && !products.data ? <LoadingState /> : (
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            {
              id: "performance", label: "Performance",
              content: liveAds && store ? (
                <MoneyGate title="Product performance" what="Revenue, units, profit and return rate for each product."><LiveProductPerformance key={store.id} storeId={store.id} currency={store.currencyCode} onOpen={openProduct} /></MoneyGate>
              ) : (
                <div className="mx-stack">
                <MoneyGate title="Product performance" what="Revenue, units, profit and return rate for each product, and what happened after each price change.">
                <div className="mx-stack">
                {/* The Products board is built from the demo data on this device, so it opens at once and never waits on the server's demo pool. The server's catalogue is only used when there is no board. */}
                {board ? (
                <div className="mx-stack">
                  {board ? <><ProductsSummary note={products.scenario === "bosta" ? undefined : "Delivery assumed: no courier connected"} board={board} onOpen={(id) => update({ productId: id })} /><ProductExplorer rows={rows} board={board} onOpen={(id) => update({ productId: id })} addCost={<AddCost />} /></> : <TopProducts rows={rows} />}
                  <p className="mx-note" style={{ margin: 0 }} data-testid="margin-definition">{MARGIN_DEFINITION}</p>
                  {board ? null : <Card title="Product performance" padded={false}><DataTable caption="Product performance" rows={rows} rowKey={(p) => p.id} columns={performance} /></Card>}
                </div>
                ) : (
                <DemoServerProducts storeId={store?.id ?? ""} currency={store?.currencyCode ?? "EGP"} onOpen={(id) => update({ productId: id, productSource: "server" })} fallback={
                <div className="mx-stack">
                  {board ? <><ProductsSummary note={products.scenario === "bosta" ? undefined : "Delivery assumed: no courier connected"} board={board} onOpen={(id) => update({ productId: id })} /><ProductExplorer rows={rows} board={board} onOpen={(id) => update({ productId: id })} addCost={<AddCost />} /></> : <TopProducts rows={rows} />}
                  <p className="mx-note" style={{ margin: 0 }} data-testid="margin-definition">{MARGIN_DEFINITION}</p>
                  {board ? null : <Card title="Product performance" padded={false}><DataTable caption="Product performance" rows={rows} rowKey={(p) => p.id} columns={performance} /></Card>}
                </div>
                } />
                )}
                {store ? <PriceChanges key={store.id} storeId={store.id} demo onOpen={(id) => update({ productId: id, productSource: "server" })} /> : null}
                </div>
                </MoneyGate>
                {/* Last in this block, so it sits right before Inventory; it brings its own heading and draws nothing on a server without it. */}
                {store?.id ? <BuyingPlan storeId={store.id} role={store.role} demo timeZone={timeZone} /> : null}
                </div>
              ),
            },
            ...(liveAds && store ? [{ id: "ads", label: "Ad spend", content: <MoneyGate title="Ad spend by product" what="Ad spend, revenue and contribution for each product, from the ads mapped to it."><ProOnly what="Product × Ads"><LiveProductAds key={store.id} storeId={store.id} currency={store.currencyCode} /></ProOnly></MoneyGate> }] : []),
            { id: "inventory", label: "Inventory", content: liveAds && store ? <LiveInventory key={store.id} storeId={store.id} role={store.role} timeZone={timeZone} /> : <div className="mx-stack">{store ? <StoreLeadTimes storeId={store.id} role={store.role} demo /> : null}<LowStock rows={rows} onOpen={(id) => update({ productId: id })} /><Card title="Inventory" padded={false}><DataTable caption="Inventory" rows={rows} rowKey={(p) => p.id} columns={inventory} /></Card></div> },
          ]}
        />
      )}
      <Drawer open={productId !== null} onClose={() => update({ productId: null, productSource: null })} title="Product details">
        {productId ? (liveAds && store ? <LiveProductDrawer key={`${store.id}:${productId}`} storeId={store.id} productId={productId} currency={store.currencyCode} /> : params.get("productSource") === "server" && store?.id ? <DemoServerProductDrawer key={`${store.id}:${productId}`} storeId={store.id} productId={productId} currency={store.currencyCode ?? "EGP"} /> : <ProductDetail id={productId} leadTimes={leadTimes} onLeadTime={setLeadTimes} link={link} />) : null}
      </Drawer>
    </div>
  );
}

const numberOf = (n: { kind: string; value?: number | null }) => (typeof n.value === "number" ? n.value : null);

/** Top products by contribution, each with its picture. Unknown contributions are listed after, never drawn as zero. */
function TopProducts({ rows }: { rows: ProductRow[] }) {
  const known = rows.filter((p) => numberOf(p.contribution) !== null).sort((a, b) => numberOf(b.contribution)! - numberOf(a.contribution)!).slice(0, 6);
  const unknown = rows.filter((p) => numberOf(p.contribution) === null);
  return (
    <div className="mx-grid mx-grid-2">
      <Card title="Top products by contribution">
        <BarList
          ariaLabel="Top products by contribution"
          items={known.map((p) => ({ key: p.id, label: p.title, value: Math.max(0, numberOf(p.contribution)!), display: egp(numberOf(p.contribution)!), leading: <ProductImage productId={p.id} title={p.title} size="sm" />, sub: `${p.unitsSold} units · net revenue ${"value" in p.netRevenue && typeof p.netRevenue.value === "number" ? egp(p.netRevenue.value) : "Unknown"}` }))}
        />
      </Card>
      <Card title="Needs a cost to show profit" money>
        {unknown.length === 0 ? <p className="mx-note">Every product has a cost.</p> : (
          <ul className="mx-plain">
            {unknown.map((p) => (
              <li key={p.id} className="mx-row"><ProductImage productId={p.id} title={p.title} size="md" /><span><strong>{p.title}</strong><br /><span className="mx-note">Contribution is Unknown</span></span><AddCost /></li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/** Products that run out within two weeks, as cards. */
function LowStock({ rows, onOpen }: { rows: ProductRow[]; onOpen: (id: string) => void }) {
  const low = rows.filter((p) => numberOf(p.daysOfCover) !== null && numberOf(p.daysOfCover)! < 21).sort((a, b) => numberOf(a.daysOfCover)! - numberOf(b.daysOfCover)!);
  if (low.length === 0) return null;
  return (
    <Card title="Running low">
      <ul className="mx-lowstock">
        {low.map((p) => (
          <li key={p.id}>
            <button type="button" className="mx-lowstock-card" onClick={() => onOpen(p.id)} aria-label={`Open ${p.title}: ${Math.round(numberOf(p.daysOfCover)!)} days of cover`}>
              <ProductImage productId={p.id} title={p.title} size="lg" />
              <strong>{p.title}</strong>
              <span><StatusDot tone={numberOf(p.daysOfCover)! < 14 ? "danger" : "warning"} /> {Math.round(numberOf(p.daysOfCover)!)} days of cover</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ProductDetail({ id, leadTimes, onLeadTime, link }: { id: string; leadTimes: LeadTimes; onLeadTime: (id: string, next: { leadTimeDays: number; safetyBufferDays: number }) => void; link: (href: string) => string }) {
  const { data, loading } = useAreaData<ProductDetailData | null>("products", (c, r) => c.productDetail(id, r));
  const [lead, setLead] = useState<string>("");
  const [buffer, setBuffer] = useState<string>("");
  const [saved, setSaved] = useState(false);
  const base = data?.product;
  const current = base ? leadTimes[id] ?? { leadTimeDays: base.leadTimeDays, safetyBufferDays: base.safetyBufferDays } : null;
  useEffect(() => { if (current) { setLead(String(current.leadTimeDays)); setBuffer(String(current.safetyBufferDays)); } }, [current?.leadTimeDays, current?.safetyBufferDays]); // eslint-disable-line react-hooks/exhaustive-deps
  if (loading) return <LoadingState />;
  if (!data || !base) {
    return <EmptyState title="This product is not in the demo data" description="Open the products list to pick a product." action={<Link className="mx-card-link" href={link("/app/business?tab=products")}>Back to products</Link>} />;
  }
  const valid = Number.isInteger(Number(lead)) && Number(lead) >= 0 && Number(lead) <= 365 && Number.isInteger(Number(buffer)) && Number(buffer) >= 0 && Number(buffer) <= 365;
  return (
    <div className="mx-stack" data-testid="product-drawer">
      <div className="mx-product-hero">
        <ProductImage productId={base.id} title={base.title} size="xl" />
        <div>
          <h3 className="mx-section-title" style={{ margin: 0 }}>{base.title}</h3>
          <p className="mx-note" style={{ margin: "4px 0 0" }}>{base.unitsSold} units sold in this period</p>
        </div>
      </div>
      <div className="mx-grid">
        <KpiTile label="Net revenue" state={base.netRevenue} format={egp} />
        <KpiTile label="Contribution" state={base.contribution} format={egp} hint={base.contribution.kind === "unknown" ? "Add a cost to see it" : undefined} />
      </div>
      <Card title="Cost per unit" padded={false} money>
        <ul className="mx-evidence">
          {data.costBreakdown.map((l) => (
            <li key={l.name}>
              <span className="mx-evidence-label">{l.name}</span>
              <span className="mx-evidence-value"><Value state={l.amount} format={egp} />{l.source ? <SourceLabel source={l.source} /> : null}{l.amount.kind === "unknown" ? <AddCost /> : null}</span>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Variants" padded={false}>
        <DataTable caption="Variants" rows={data.variants} rowKey={(v) => v.id} columns={[
          { key: "t", header: "Variant", render: (v) => v.title },
          { key: "s", header: "SKU", render: (v) => v.sku },
          { key: "k", header: "Stock", align: "end", render: (v) => <Value state={v.stock} format={units} /> },
          { key: "u", header: "Units sold", align: "end", render: (v) => v.unitsSold },
        ]} />
      </Card>
      <fieldset className="mx-status-box">
        <legend>Lead time and safety buffer (demo only)</legend>
        <div className="mx-row">
          <label className="mx-filter-field"><span>Lead time (days)</span><input type="number" min={0} max={365} aria-label="Lead time in days" value={lead} onChange={(e) => { setLead(e.target.value); setSaved(false); }} /></label>
          <label className="mx-filter-field"><span>Safety buffer (days)</span><input type="number" min={0} max={365} aria-label="Safety buffer in days" value={buffer} onChange={(e) => { setBuffer(e.target.value); setSaved(false); }} /></label>
        </div>
        <div className="mx-row">
          <Button variant="primary" disabled={!valid} onClick={() => { onLeadTime(id, { leadTimeDays: Number(lead), safetyBufferDays: Number(buffer) }); setSaved(true); }}>Save</Button>
          {!valid ? <span className="mx-note">Use whole days from 0 to 365.</span> : saved ? <span className="mx-note" role="status">Saved for this demo.</span> : null}
        </div>
      </fieldset>
      {data.findings.length > 0 ? (
        <Card title="Advisor findings for this product">
          <ul className="mx-finding-list">{data.findings.map((f) => <li key={f.id}><strong>{f.title}</strong><p>{f.nextCheck}</p></li>)}</ul>
        </Card>
      ) : null}
    </div>
  );
}
