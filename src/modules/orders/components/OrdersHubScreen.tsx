"use client";

import { guardMoney } from "@/shared/lib/money-access";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { HideInEmbed, Badge, BarList, Button, Card, ChannelMark, DataTable, Donut, DsPageHeader, Drawer, EmptyState, FilterBar, KpiTile, PerformanceChart, ProductCell, ScoreRing, SourceLabel, Tabs, Value, demoProductIdFromTitle, type Column } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useSession } from "@/modules/session/SessionProvider";
import { UnmatchedShipments } from "./UnmatchedShipments";
import { CostPerOrderCard } from "@/modules/business-performance/components/CostPerOrder";
import { LiveCourierQuality } from "./LiveCourierQuality";
import { DeliveryBoard } from "./DeliveryBoard";
import { LiveLostStuck } from "./LiveLostStuck";
import { LiveDeliveryBoard } from "./LiveDeliveryBoard";
import { LiveDelivery } from "./LiveDelivery";
import { LiveReturns, LiveRightNow } from "./LiveDeliveryBoards";
import { LiveOrderPanel } from "./LiveOrderPanel";
import { LiveOrdersList } from "./LiveOrdersList";
import { LiveShipmentPanel } from "./LiveShipmentPanel";
import { OrderAttributionPanel } from "./OrderAttributionPanel";
import type { DeliveryData, DeliveryGroup, OrderDetailData, OrderListRow, ShopifyStatus } from "@/modules/demo-data/types";
import { carryFilters } from "@/shared/filters/shared-filters";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";

const egp = guardMoney((n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`);
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const TABS = ["orders", "delivery"] as const;
const PAGE = 25;
const STATUSES: ShopifyStatus[] = ["unfulfilled", "fulfilled", "partially fulfilled", "cancelled", "refunded"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const STATUS_COLOR: Record<ShopifyStatus, string> = { fulfilled: "var(--mx-chart-3)", unfulfilled: "var(--mx-chart-2)", "partially fulfilled": "var(--mx-chart-1)", cancelled: "#98a2b3", refunded: "var(--mx-chart-4)" };
const sourceChannel = (src: string) => (/meta|facebook|instagram/i.test(src) ? "meta" : /tiktok/i.test(src) ? "tiktok" : /google/i.test(src) ? "google" : null);

/** The period at a glance: order status, payment method and where the orders came from. Counts come from the same rows as the table below. */
function OrdersSummary({ rows }: { rows: OrderListRow[] }) {
  if (rows.length === 0) return null;
  const total = rows.reduce((t, r) => t + r.total, 0);
  const count = (key: (r: OrderListRow) => string) => { const m = new Map<string, number>(); for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const byStatus = count((r) => r.status);
  const byPayment = count((r) => r.payment);
  const bySource = count((r) => r.source);
  return (
    <div className="mx-grid mx-grid-3" data-testid="orders-summary">
      <Card title="Order status">
        <Donut
          ariaLabel={`Share of orders by fulfilment stage: ${byStatus.map(([k, v]) => `${k} ${v}`).join(", ")}`}
          centerValue={String(rows.length)}
          centerLabel="orders"
          size={140}
          thickness={18}
          segments={byStatus.map(([k, v]) => ({ label: cap(k), value: v, color: STATUS_COLOR[k as ShopifyStatus] ?? "#98a2b3", display: String(v) }))}
        />
      </Card>
      <Card title="Payment method">
        <BarList ariaLabel="Share of orders by how customers paid" items={byPayment.map(([k, v], i) => ({ key: k, label: k, value: v, display: `${v} · ${Math.round((v / rows.length) * 100)}%`, color: i === 0 ? "var(--mx-chart-1)" : "var(--mx-chart-2)" }))} />
        <p className="mx-note" style={{ marginBlockStart: "var(--mx-space-3)" }}>Order value in this period: {egp(total)} · average {egp(total / rows.length)}</p>
      </Card>
      <Card title="Where orders came from">
        <BarList ariaLabel="Share of orders by where they came from" items={bySource.map(([k, v]) => { const ch = sourceChannel(k); return { key: k, label: k, value: v, display: String(v), color: ch === "meta" ? "var(--mx-chart-1)" : ch === "tiktok" ? "var(--mx-chart-4)" : ch === "google" ? "var(--mx-chart-2)" : "#98a2b3", leading: ch ? <ChannelMark channel={ch} size={22} /> : undefined }; })} />
      </Card>
    </div>
  );
}

function DeliveryBadge({ d }: { d: OrderListRow["delivery"] }) {
  switch (d) {
    case "assumed-delivered": return <Badge tone="info">Assumed delivered</Badge>;
    case "delivered": return <Badge tone="success">Delivered</Badge>;
    case "refused": return <Badge tone="danger">Refused</Badge>;
    case "returned": return <Badge tone="warning">Returned</Badge>;
    case "in-transit": return <Badge tone="neutral">In transit</Badge>;
    default: return <Badge tone="neutral">Cancelled</Badge>;
  }
}

export function OrdersHubScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { timeZone } = useSharedFilters();
  const { store } = useSession();
  const [dataSource] = useDataSource(store?.id);
  const tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as (typeof TABS)[number]) : "orders";
  const orderId = params.get("orderId");
  const shipmentId = params.get("shipmentId");
  const list = useAreaData<OrderListRow[]>("orders", (c, r) => c.ordersList(r));
  const delivery = useAreaData<DeliveryData>("orders", (c, r) => c.delivery(r));
  const [filters, setFilters] = useState({ status: "", payment: "", region: "", source: "", query: "" });
  const [page, setPage] = useState(0);
  const link = (href: string) => carryFilters(href, params);
  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) { if (v === null) next.delete(k); else next.set(k, v); }
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  const rows = useMemo(() => list.data ?? [], [list.data]);
  const options = useMemo(() => ({
    payment: [...new Set(rows.map((r) => r.payment))].sort(),
    region: [...new Set(rows.map((r) => r.region))].sort(),
    source: [...new Set(rows.map((r) => r.source))].sort(),
  }), [rows]);
  const filtered = rows.filter((r) =>
    (!filters.status || r.status === filters.status) && (!filters.payment || r.payment === filters.payment) &&
    (!filters.region || r.region === filters.region) && (!filters.source || r.source === filters.source) &&
    (!filters.query || r.id.includes(filters.query.trim())));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages - 1);
  const visible = filtered.slice(current * PAGE, current * PAGE + PAGE);
  const change = (key: keyof typeof filters, value: string) => { setFilters({ ...filters, [key]: value }); setPage(0); };

  const columns: Column<OrderListRow>[] = [
    { key: "id", header: "Order", render: (o) => <button type="button" className="mx-link-button" onClick={() => update({ orderId: o.id })}>{o.id}</button> },
    { key: "date", header: "Date", render: (o) => formatStoreDate(o.date, timeZone) },
    { key: "status", header: "Status", render: (o) => cap(o.status) },
    { key: "pay", header: "Payment", render: (o) => o.payment },
    { key: "region", header: "Region", render: (o) => o.region },
    { key: "source", header: "Source", render: (o) => o.source },
    { key: "total", header: "Total", align: "end", render: (o) => egp(o.total) },
    { key: "del", header: "Delivery", render: (o) => <DeliveryBadge d={o.delivery} /> },
    { key: "fee", header: "Bosta fee", align: "end", render: (o) => <Value state={o.courierFee} format={egp} /> },
    { key: "shopify", header: "Shopify", render: (o) => <a className="mx-card-link" href={o.shopifyUrl} target="_blank" rel="noreferrer" aria-label={`Open ${o.id} in Shopify`}>Open</a> },
  ];

  return (
    <div className="mx-page" data-testid="orders-screen">
      <DsPageHeader title="Orders" description="Orders, order detail and delivery outcomes, with or without a courier." preview={dataSource !== "live"} actions={<ScenarioSwitch live />} />
      {list.error ? <EmptyState title="Could not load Orders" description={list.error} /> : !list.data && !(dataSource === "live" && store?.id) ? <EmptyState title="Loading…" /> : (
        <Tabs
          active={tab}
          onChange={(id) => update({ tab: id === "orders" ? null : id, orderId: null })}
          tabs={[
            {
              id: "orders", label: "Orders",
              content: dataSource === "live" && store?.id ? <LiveOrdersList key={store.id} storeId={store.id} timeZone={timeZone} onOpen={(id) => update({ orderId: id })} /> : (
                <div className="mx-stack">
                  <OrdersSummary rows={rows} />
                  <FilterBar label="Order filters">
                    <input aria-label="Search by order number" placeholder="Order number" value={filters.query} onChange={(e) => change("query", e.target.value)} />
                    <select aria-label="Status" value={filters.status} onChange={(e) => change("status", e.target.value)}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{cap(s)}</option>)}</select>
                    <select aria-label="Payment method" value={filters.payment} onChange={(e) => change("payment", e.target.value)}><option value="">All payment methods</option>{options.payment.map((o) => <option key={o}>{o}</option>)}</select>
                    <select aria-label="Region" value={filters.region} onChange={(e) => change("region", e.target.value)}><option value="">All regions</option>{options.region.map((o) => <option key={o}>{o}</option>)}</select>
                    <select aria-label="Source" value={filters.source} onChange={(e) => change("source", e.target.value)}><option value="">All sources</option>{options.source.map((o) => <option key={o}>{o}</option>)}</select>
                    <span className="mx-filter-meta" data-testid="order-count">{filtered.length} orders</span>
                  </FilterBar>
                  <Card title="Orders" padded={false}>
                    <DataTable caption="Orders" rows={visible} rowKey={(o) => o.id} columns={columns} empty={<EmptyState title="No orders match these filters" />} />
                    <div className="mx-row mx-pager">
                      <Button variant="secondary" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</Button>
                      <span className="mx-note" data-testid="page-status">Page {current + 1} of {pages}</span>
                      <Button variant="secondary" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</Button>
                    </div>
                  </Card>
                  <p className="mx-note">Customers appear only as anonymous keys. Open an order in Shopify to see more.</p>
                </div>
              ),
            },
            { id: "delivery", label: "Delivery outcomes", content: dataSource === "live" && store?.id ? <div className="mx-stack"><LiveDeliveryBoard key={`b-${store.id}`} storeId={store.id} link={link} /><LiveCourierQuality key={store.id} storeId={store.id} timeZone={timeZone} onOpenOrder={(id) => update({ orderId: id })} onOpenShipment={(id) => update({ shipmentId: id })} /><UnmatchedShipments key={`u-${store.id}`} storeId={store.id} timeZone={timeZone} onOpenShipment={(id) => update({ shipmentId: id })} /><LiveLostStuck key={`ls-${store.id}`} storeId={store.id} timeZone={timeZone} onOpenOrder={(id) => update({ orderId: id })} /><LiveRightNow key={`rn-${store.id}`} storeId={store.id} /><LiveReturns key={`rt-${store.id}`} storeId={store.id} /><LiveDelivery key={`d-${store.id}`} storeId={store.id} timeZone={timeZone} /></div> : delivery.data ? (delivery.data.board ? <DeliveryBoard board={delivery.data.board} link={link} /> : <DeliveryOutcomes d={delivery.data} timeZone={timeZone} link={link} />) : <EmptyState title="Loading…" /> },
          ]}
        />
      )}
      <Drawer open={orderId !== null} onClose={() => update({ orderId: null })} title={orderId ? (dataSource === "live" ? "Order" : `Order ${orderId}`) : "Order"}>
        {orderId && dataSource === "live" && store?.id ? (
          // A real order opened with the Data switch on "Live store": everything Metrico knows about it, then why it was attributed.
          <div className="mx-stack" data-testid="order-drawer-live">
            <p className="mx-note" style={{ margin: 0 }}>Real data from Shopify, your costs and your courier. Anything Metrico cannot work out is Unknown with the reason, never 0.</p>
            <LiveOrderPanel key={`${store.id}:${orderId}`} storeId={store.id} orderId={orderId} timeZone={timeZone} onOpenShipment={(id) => update({ shipmentId: id })} />
            <Card title="Why was this order attributed?"><div data-testid="order-attribution-section"><OrderAttributionPanel key={`${store.id}:${orderId}`} storeId={store.id} orderId={orderId} timeZone={timeZone} /></div></Card>
          </div>
        ) : orderId ? <OrderDetail id={orderId} timeZone={timeZone} link={link} /> : null}
      </Drawer>
      <Drawer open={shipmentId !== null && dataSource === "live" && !!store?.id} onClose={() => update({ shipmentId: null })} title="Shipment">
        {shipmentId && dataSource === "live" && store?.id ? <LiveShipmentPanel key={`${store.id}:${shipmentId}`} storeId={store.id} shipmentId={shipmentId} timeZone={timeZone} onOpenOrder={(id) => update({ orderId: id, shipmentId: null })} onOpenShipment={(id) => update({ shipmentId: id })} /> : null}
      </Drawer>
    </div>
  );
}

function OrderDetail({ id, timeZone, link }: { id: string; timeZone: string; link: (h: string) => string }) {
  const { data, loading } = useAreaData<OrderDetailData | null>("orders", (c) => c.orderDetail(id));
  if (loading) return <EmptyState title="Loading…" />;
  if (!data) return <EmptyState title="This order is not in the demo data" description="Open the orders list to pick an order." action={<Link className="mx-card-link" href={link("/app/orders")}>Back to orders</Link>} />;
  return (
    <div className="mx-stack" data-testid="order-drawer">
      <dl className="mx-finding-meta">
        <div><dt>Date</dt><dd>{formatStoreDate(data.date, timeZone)}</dd></div>
        <div><dt>Status</dt><dd>{data.status}</dd></div>
        <div><dt>Payment</dt><dd>{data.payment}</dd></div>
        <div><dt>Region</dt><dd>{data.region}</dd></div>
        <div><dt>Attribution source</dt><dd>{data.source}</dd></div>
        <div><dt>Shipping cost source</dt><dd>{data.shippingCostSource}</dd></div>
      </dl>
      <Card title="Lines" padded={false}>
        <DataTable caption="Order lines" rows={data.lines} rowKey={(l) => l.title} columns={[
          { key: "t", header: "Product", render: (l) => <ProductCell productId={demoProductIdFromTitle(l.title)} title={l.title} sub={`${l.qty} × ${egp(l.price)}`} /> },
          { key: "q", header: "Qty", align: "end", render: (l) => l.qty },
          { key: "p", header: "Price", align: "end", render: (l) => egp(l.price) },
          { key: "c", header: "Unit cost", align: "end", render: (l) => <Value state={l.unitCost} format={egp} /> },
        ]} />
        <ul className="mx-evidence">
          <li><span className="mx-evidence-label">Discounts</span><span className="mx-evidence-value">{egp(-data.discount)}<SourceLabel source="shopify" /></span></li>
          <li><span className="mx-evidence-label">Refunds</span><span className="mx-evidence-value">{egp(-data.refund)}<SourceLabel source="shopify" /></span></li>
          <li><span className="mx-evidence-label">Shipping charged</span><span className="mx-evidence-value">{egp(data.shippingCharged)}<SourceLabel source="shopify" /></span></li>
          <li><span className="mx-evidence-label">Total</span><span className="mx-evidence-value">{egp(data.total)}</span></li>
        </ul>
      </Card>
      <Card title="Costs and contribution" padded={false} money>
        <ul className="mx-evidence">
          {data.costs.map((c) => (
            <li key={c.name}><span className="mx-evidence-label">{c.name}</span><span className="mx-evidence-value"><Value state={c.amount} format={egp} />{c.source ? <SourceLabel source={c.source} /> : null}</span></li>
          ))}
          <li><span className="mx-evidence-label">Contribution</span><span className="mx-evidence-value" data-testid="order-contribution"><Value state={data.contribution} format={egp} /></span></li>
        </ul>
        {data.contributionNote ? <p className="mx-note mx-cohort-note">{data.contributionNote}</p> : null}
      </Card>
      <Card title="Delivery timeline">
        <ol className="mx-timeline" data-testid="order-timeline">
          {data.timeline.map((e) => <li key={`${e.step}-${e.date}`}><strong>{e.step}</strong> <span className="mx-note">{formatStoreDate(e.date, timeZone)}</span> <SourceLabel source={e.source} /></li>)}
          {data.delivery === "assumed-delivered" ? <li><strong>Delivery</strong> <Badge tone="info">Assumed delivered</Badge> <span className="mx-note">No courier is connected.</span></li> : null}
        </ol>
      </Card>
      <a className="mx-card-link" href={data.shopifyUrl} target="_blank" rel="noreferrer">Open this order in Shopify</a>
    </div>
  );
}

function DeliveryOutcomes({ d, timeZone, link }: { d: DeliveryData; timeZone: string; link: (h: string) => string }) {
  const groupCols = (title: string): Column<DeliveryGroup>[] => [
    { key: "l", header: title, render: (g) => (title === "Product" ? <ProductCell productId={demoProductIdFromTitle(g.label)} title={g.label} /> : g.label) },
    { key: "s", header: "Shipments", align: "end", render: (g) => g.shipments },
    { key: "d", header: "Delivery rate", align: "end", render: (g) => <Value state={g.deliveryRate} format={pct} /> },
    { key: "r", header: "Refusal rate", align: "end", render: (g) => <Value state={g.refusalRate} format={pct} /> },
  ];
  const rate = (n: { kind: string; value?: number | null }) => (typeof n.value === "number" ? Math.round(n.value * 100) : null);
  return (
    <div className="mx-stack" data-testid="delivery-tab">
      <HideInEmbed><CostPerOrderCard /></HideInEmbed>
      <Card title="Fulfilment status">
        <Donut
          ariaLabel={`Share of orders by fulfilment stage: ${STATUSES.map((x) => `${x} ${d.statusCounts[x]}`).join(", ")}`}
          centerValue={String(STATUSES.reduce((t, x) => t + d.statusCounts[x], 0))}
          centerLabel="orders"
          segments={STATUSES.map((x) => ({ label: cap(x), value: d.statusCounts[x], color: STATUS_COLOR[x], display: String(d.statusCounts[x]) }))}
        />
      </Card>
      <div className="mx-grid">
        {STATUSES.map((s) => <KpiTile key={s} label={cap(s)} state={{ kind: "number", value: d.statusCounts[s], source: "shopify" }} hint="Shopify fulfillment" />)}
        <KpiTile label="Average time to fulfil" state={d.avgFulfilHours} format={(n) => `${n} hours`} />
      </div>
      {d.courierConnected ? (
        <Card title="Delivery outcomes">
          <div className="mx-rings">
            {[["Delivered", rate(d.rates.deliveryRate), "success"], ["Refused", rate(d.rates.refusalRate), "danger"], ["Returned to origin", rate(d.rates.returnRate), "warning"]].map(([label, v, tone]) => (v === null ? null : <div key={label as string} className="mx-ring-item"><ScoreRing value={v as number} label="%" tone={tone as "success" | "danger" | "warning"} size={104} /><span>{label}</span></div>))}
          </div>
        </Card>
      ) : null}
      <div className="mx-grid">
        <KpiTile label="Delivery rate" state={d.rates.deliveryRate} format={pct} />
        <KpiTile label="Refusal rate" state={d.rates.refusalRate} format={pct} />
        <KpiTile label="Return-to-origin rate" state={d.rates.returnRate} format={pct} />
        <KpiTile label="Average delivery time" state={d.avgDeliveryDays} format={(n) => `${n} days`} />
        <KpiTile label="Bosta fee per order" state={d.feePerOrder} format={egp} />
      </div>
      {!d.courierConnected ? (
        <Card title="Courier outcomes">
          <p style={{ margin: 0 }}>Delivery, refusal and return rates need a courier. Without one, revenue is assumed delivered.</p>
          <div className="mx-row" style={{ marginBlockStart: "var(--mx-space-3)" }}><Link className="mx-button mx-button-primary" href={link("/app/integrations")}>Connect Bosta</Link></div>
        </Card>
      ) : (
        <>
          <Card title="Shipment funnel">
            <BarList
              ariaLabel="Shipment status funnel"
              items={d.funnel!.filter((f) => "value" in f.count && typeof f.count.value === "number").map((f) => ({ key: f.step, label: f.step, value: (f.count as { value: number }).value, display: String((f.count as { value: number }).value), color: /refused|returned/i.test(f.step) ? "var(--mx-danger)" : /delivered/i.test(f.step) ? "var(--mx-chart-3)" : "var(--mx-chart-1)" }))}
            />
          </Card>
          <Card title="Shipment status funnel" padded={false}>
            <DataTable caption="Shipment status funnel" rows={d.funnel!} rowKey={(f) => f.step} columns={[
              { key: "s", header: "Step", render: (f) => f.step },
              { key: "c", header: "Shipments", align: "end", render: (f) => <Value state={f.count} /> },
            ]} />
          </Card>
          <Card title="Delivered and returned by day">
            <PerformanceChart
              title="Daily"
              dates={d.timeline!.map((x) => x.date)}
              labels={d.timeline!.map((x) => formatStoreDate(x.date, timeZone, { month: "short", day: "numeric" }))}
              longLabels={d.timeline!.map((x) => formatStoreDate(x.date, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
              metrics={[
                { key: "delivered", label: "Delivered", color: "var(--mx-chart-3)", values: d.timeline!.map((x) => x.delivered), format: (n) => `${Math.round(n)} shipments` },
                { key: "returned", label: "Returned or refused", color: "var(--mx-chart-2)", values: d.timeline!.map((x) => x.returned), format: (n) => `${Math.round(n)} shipments` },
              ]}
            />
            <p className="mx-visually-hidden">Shipments delivered, and returned or refused, on each day of the period.</p>
          </Card>
          <Card title="By region" padded={false}><DataTable caption="Delivery by region" rows={d.byRegion!} rowKey={(g) => g.label} columns={groupCols("Region")} /></Card>
          <Card title="By product" padded={false}><DataTable caption="Delivery by product" rows={d.byProduct!} rowKey={(g) => g.label} columns={groupCols("Product")} /></Card>
          <Card title="Unmatched shipments" padded={false}>
            <DataTable caption="Unmatched shipments" rows={d.unmatched!} rowKey={(u) => u.tracking} columns={[
              { key: "t", header: "Tracking", render: (u) => u.tracking },
              { key: "c", header: "Created", render: (u) => formatStoreDate(u.createdAt, timeZone) },
              { key: "r", header: "Region", render: (u) => u.region },
              { key: "a", header: "Cash to collect", align: "end", render: (u) => egp(u.cod) },
            ]} />
            <p className="mx-note mx-cohort-note">Bosta shipments with no matching Shopify order. They can be linked by hand later.</p>
          </Card>
        </>
      )}
    </div>
  );
}
