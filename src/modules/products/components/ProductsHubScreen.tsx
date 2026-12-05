"use client";

import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, DataTable, DsPageHeader, Drawer, EmptyState, KpiTile, SourceLabel, Tabs, Value, type Column } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { AdvisorData, ProductDetailData, ProductRow, ProductsData } from "@/modules/demo-data/types";
import { useSession } from "@/modules/session/SessionProvider";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { carryFilters } from "@/shared/filters/shared-filters";
import { formatStoreDate } from "@/shared/lib/store-time";

const egp = (n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`;
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const days = (n: number) => `${Math.round(n)} days`;
const units = (n: number) => `${Math.round(n)} units`;
const TABS = ["performance", "inventory", "recommendations"] as const;
type TabId = (typeof TABS)[number];
/** Missing costs are fixed in Settings, under Costs. */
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
  const tab: TabId = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as TabId) : "performance";
  const productId = params.get("productId");
  const products = useAreaData<ProductsData>("products", (c, r) => c.products(r));
  const advisor = useAreaData<AdvisorData>("advisor", (c, r) => c.advisor(r));
  const [leadTimes, setLeadTimes] = useLeadTimes(store?.id);
  const link = (href: string) => carryFilters(href, params);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) { if (v === null) next.delete(k); else next.set(k, v); }
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  const setTab = (id: string) => update({ tab: id === "performance" ? null : id, productId: null });

  const rows: ProductRow[] = (products.data?.items ?? []).map((p) => {
    const edited = leadTimes[p.id];
    if (!edited) return p;
    // A merchant-edited lead time changes the reorder point, which stays an estimate.
    return { ...p, ...edited, reorderPoint: p.dailyUnits > 0 ? { kind: "estimated" as const, value: Math.ceil(p.dailyUnits * (edited.leadTimeDays + edited.safetyBufferDays)) } : p.reorderPoint };
  });

  const performance: Column<ProductRow>[] = [
    { key: "t", header: "Product", render: (p) => <button type="button" className="mx-link-button" onClick={() => update({ productId: p.id })}>{p.title}</button> },
    { key: "n", header: "Net revenue", align: "end", render: (p) => <Value state={p.netRevenue} format={egp} /> },
    { key: "u", header: "Units", align: "end", render: (p) => p.unitsSold },
    { key: "c", header: "COGS", align: "end", render: (p) => (p.cogs.kind === "unknown" ? <span><Value state={p.cogs} /> <AddCost /></span> : <Value state={p.cogs} format={egp} />) },
    { key: "k", header: "Contribution", align: "end", render: (p) => <Value state={p.contribution} format={egp} /> },
    { key: "a", header: "Mapped ad spend", align: "end", render: (p) => <Value state={p.mappedAdSpend} format={egp} /> },
    { key: "r", header: "Return rate", align: "end", render: (p) => <Value state={p.returnRate} format={pct} /> },
  ];
  const inventory: Column<ProductRow>[] = [
    { key: "t", header: "Product", render: (p) => <button type="button" className="mx-link-button" onClick={() => update({ productId: p.id })}>{p.title}</button> },
    { key: "s", header: "Stock on hand", align: "end", render: (p) => <Value state={p.stock} format={units} /> },
    { key: "d", header: "Days of cover", align: "end", render: (p) => <Value state={p.daysOfCover} format={days} /> },
    { key: "o", header: "Stock-out date", align: "end", render: (p) => <Value state={p.stockOutDate} format={(d) => formatStoreDate(d, timeZone)} /> },
    { key: "p", header: "Reorder point", align: "end", render: (p) => <Value state={p.reorderPoint} format={units} /> },
    { key: "v", header: "Stock value", align: "end", render: (p) => (p.stockValue.kind === "unknown" && p.cogs.kind === "unknown" ? <span><Value state={p.stockValue} /> <AddCost /></span> : <Value state={p.stockValue} format={egp} />) },
    { key: "l", header: "Lead time + buffer", align: "end", render: (p) => `${p.leadTimeDays} + ${p.safetyBufferDays} days` },
  ];
  const findings = (advisor.data?.findings ?? []).filter((f) => f.area === "products");

  return (
    <div className="mx-page" data-testid="products-screen">
      <DsPageHeader title="Products" description="Performance, inventory and mapped ad spend for each product." preview actions={<ScenarioSwitch />} />
      {products.error ? <EmptyState title="Could not load Products" description={products.error} /> : !products.data ? <EmptyState title="Loading…" /> : (
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            {
              id: "performance", label: "Performance",
              content: (
                <div className="mx-stack">
                  <Card title="Product performance" padded={false}><DataTable caption="Product performance" rows={rows} rowKey={(p) => p.id} columns={performance} /></Card>
                  <p className="mx-note">Mapped ad spend is shared by each product&apos;s part of paid orders, so it is Estimated. {rows.some((p) => p.returnRate.kind === "courier-confirmed") ? "Return rate counts Courier-confirmed returns and refusals." : "Return rate comes from Shopify refunds; connect a courier for confirmed returns and refusals."}</p>
                </div>
              ),
            },
            { id: "inventory", label: "Inventory", content: <Card title="Inventory" padded={false}><DataTable caption="Inventory" rows={rows} rowKey={(p) => p.id} columns={inventory} /></Card> },
            {
              id: "recommendations", label: "Recommendations",
              content: findings.length === 0 ? <EmptyState title="No product recommendations" description="Product findings from the Advisor appear here." /> : (
                <Card title="Product findings from the Advisor" actions={<Link className="mx-card-link" href={link("/app/advisor")}>Open Advisor</Link>} padded={false}>
                  <ul className="mx-finding-list">
                    {findings.map((f) => (
                      <li key={f.id}>
                        <div className="mx-finding-head"><Badge tone={f.severity === "high" ? "danger" : f.severity === "medium" ? "warning" : "neutral"}>{f.severity}</Badge><strong>{f.title}</strong></div>
                        <p>{f.why}</p>
                        <p className="mx-finding-next"><strong>Next check:</strong> {f.nextCheck}</p>
                        <Link className="mx-card-link" href={link(`/app/advisor#${f.id}`)}>View evidence in the Advisor</Link>
                      </li>
                    ))}
                  </ul>
                </Card>
              ),
            },
          ]}
        />
      )}
      <p className="mx-classic-link"><Link href={link("/app/products/classic")}>Open the classic products page with live store data</Link></p>
      <Drawer open={productId !== null} onClose={() => update({ productId: null })} title="Product details">
        {productId ? <ProductDetail id={productId} leadTimes={leadTimes} onLeadTime={setLeadTimes} link={link} /> : null}
      </Drawer>
    </div>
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
  if (loading) return <EmptyState title="Loading…" />;
  if (!data || !base) {
    return <EmptyState title="This product is not in the demo data" description="Live products are on the classic page." action={<Link className="mx-card-link" href={link(`/app/products/classic/${id}`)}>Open the classic product page</Link>} />;
  }
  const valid = Number.isInteger(Number(lead)) && Number(lead) >= 0 && Number(lead) <= 365 && Number.isInteger(Number(buffer)) && Number(buffer) >= 0 && Number(buffer) <= 365;
  return (
    <div className="mx-stack" data-testid="product-drawer">
      <h3 className="mx-section-title" style={{ margin: 0 }}>{base.title}</h3>
      <div className="mx-grid">
        <KpiTile label="Net revenue" state={base.netRevenue} format={egp} />
        <KpiTile label="Contribution" state={base.contribution} format={egp} hint={base.contribution.kind === "unknown" ? "Add a cost to see it" : undefined} />
      </div>
      <Card title="Cost per unit" padded={false}>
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
