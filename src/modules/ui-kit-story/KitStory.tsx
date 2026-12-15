"use client";

import { useState } from "react";
import { Card, DataTable, DsPageHeader, EmptyState } from "@/shared/design-system";
import {
  CompareChart, CoverageBar, DonutCard, FilterChips, HeroTabStrip, MetricCard, RankedList, RowDrawer, TabbedCard, useUrlChoice, type HeroItem,
} from "@/shared/design-system/kit";
import { useWorkspaceTheme } from "@/modules/shell/workspace-theme";
import { count, FIXTURE, money, OUTCOMES, percent, PRODUCTS, SHIPMENTS, SHIPMENT_CHIPS } from "./fixtures";

/* The story page for the AHM-315 kit: every component on fixtures in the shape the backend returns, with a courier switch and a theme switch.
   Hero numbers first, then charts and ranked lists, tables last, which is the layout every screen follows. */

const MODES = ["courier", "no-courier"] as const;

export function KitStory() {
  const [mode, setMode] = useUrlChoice("mode", MODES, "courier");
  const courier = mode === "courier";
  const { theme, setTheme } = useWorkspaceTheme();
  const [chip, setChip] = useState("all");
  const [product, setProduct] = useState<string | null>(null);
  const [shipment, setShipment] = useState<string | null>(null);

  const hero: HeroItem[] = [
    { id: "revenue", label: "Net revenue", metric: FIXTURE.netRevenue, format: money },
    { id: "ads", label: "Ad spend", metric: FIXTURE.adSpend, format: money },
    { id: "contribution", label: "Contribution", metric: FIXTURE.contribution, format: money },
    { id: "orders", label: "Orders", metric: FIXTURE.orders, format: count },
    { id: "returns", label: "Return rate", metric: FIXTURE.returnRate, format: percent, courierOnly: true },
    { id: "collected", label: "COD collected", metric: FIXTURE.codCollected, format: money, courierOnly: true },
  ];
  const openProduct = PRODUCTS.find((p) => p.key === product);
  const openShipment = SHIPMENTS.find((s) => s.id === shipment);
  const visible = SHIPMENTS.filter((s) => chip === "all" || s.status === chip);

  return (
    <div className="mx-page mx-kit" data-testid="kit-story" data-mode={mode}>
      <DsPageHeader title="UI kit: richer cards" description="Every shared component on fixtures in the backend's metric shape. Unknown is never 0, a missing previous period shows no change, and nothing here is calculated on this side." preview />
      <div className="mx-kit-controls" role="group" aria-label="Story controls">
        <div className="mx-kit-switch" role="radiogroup" aria-label="Courier mode">
          {MODES.map((m) => <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}>{m === "courier" ? "With courier" : "Without courier"}</button>)}
        </div>
        <div className="mx-kit-switch" role="radiogroup" aria-label="Theme">
          {(["light", "dark"] as const).map((t) => <button key={t} type="button" role="radio" aria-checked={theme === t} onClick={() => setTheme(t)}>{t === "light" ? "Light" : "Dark"}</button>)}
        </div>
      </div>

      <div className="mx-stack">
        <section aria-labelledby="kit-hero">
          <h2 id="kit-hero" className="mx-section-title">Hero tab strip</h2>
          <HeroTabStrip items={hero} ariaLabel="Headline numbers" courierConnected={courier}>
            {(item) => (
              <div className="mx-stack" data-testid="hero-panel" data-metric={item.id}>
                {item.metric.series ? <CompareChart series={item.metric.series} format={item.format} ariaLabel={`${item.label}, by day, against the previous period`} /> : null}
                {item.metric.coverage ? <CoverageBar coverage={item.metric.coverage} noun="variants have a cost" actionLabel="Add costs" href="/app/settings" /> : null}
              </div>
            )}
          </HeroTabStrip>
        </section>

        <section aria-labelledby="kit-cards">
          <h2 id="kit-cards" className="mx-section-title">KPI cards</h2>
          <div className="mx-kit-grid">
            <MetricCard label="Net revenue" metric={FIXTURE.netRevenue} format={money} money />
            <MetricCard label="Ad spend" metric={FIXTURE.adSpend} format={money} shareLabel="net revenue" money hint="Up is bad for a cost" />
            <MetricCard label="Shipping cost" metric={FIXTURE.shippingCost} format={money} shareLabel="net revenue" money />
            <MetricCard label="Orders" metric={FIXTURE.orders} format={count} hint="No change" />
            <MetricCard label="Revenue, new store" metric={FIXTURE.newStoreRevenue} format={money} money />
            <MetricCard label="Contribution" metric={FIXTURE.contribution} format={money} shareLabel="net revenue" money />
            <MetricCard label="Payment fees" metric={FIXTURE.paymentFees} format={money} money unknownReason="8 of 10 gateways report a fee" />
            <MetricCard label="Refunds" metric={FIXTURE.unknownNothing} format={money} money unknownReason="Not synced yet" />
            <MetricCard label="Return rate" metric={FIXTURE.returnRate} format={percent} courierOnly courierConnected={courier} />
            <MetricCard label="COD collected" metric={FIXTURE.codCollected} format={money} courierOnly courierConnected={courier} money />
          </div>
        </section>

        <section aria-labelledby="kit-tabbed">
          <h2 id="kit-tabbed" className="mx-section-title">Tabbed card</h2>
          <TabbedCard
            title="Cash"
            param="cash"
            money
            tabs={[
              { id: "on-the-road", label: "On the road", content: <div className="mx-kit-grid"><MetricCard label="On the road" metric={FIXTURE.onTheRoad} format={money} courierOnly courierConnected={courier} money /></div> },
              { id: "collected", label: "Collected, not paid", content: <div className="mx-kit-grid"><MetricCard label="Collected, not paid" metric={FIXTURE.collectedNotPaid} format={money} courierOnly courierConnected={courier} money /></div> },
              { id: "paid-out", label: "Paid out", content: <div className="mx-kit-grid"><MetricCard label="Paid out" metric={FIXTURE.paidOut} format={money} courierOnly courierConnected={courier} money /></div> },
            ]}
          />
        </section>

        <section aria-labelledby="kit-charts">
          <h2 id="kit-charts" className="mx-section-title">This period against the previous period</h2>
          <div className="mx-kit-two">
            <Card title="Net revenue, bars" money><CompareChart series={FIXTURE.netRevenue.series!} format={money} ariaLabel="Net revenue by day, bars" /></Card>
            <Card title="Ad spend, line" money><CompareChart mode="line" series={FIXTURE.adSpend.series!} format={money} ariaLabel="Ad spend by day, line" /></Card>
          </div>
        </section>

        <section aria-labelledby="kit-donut">
          <h2 id="kit-donut" className="mx-section-title">Donut with legend and ranked list</h2>
          <div className="mx-kit-two">
            <Card title="Delivery outcomes">
              {courier ? <DonutCard items={OUTCOMES} centerValue="1,204" centerLabel="orders" ariaLabel="Delivery outcomes" formatValue={count} /> : <EmptyState title="Connect a courier to see this" description="Delivery outcomes come from your courier." />}
            </Card>
            <Card title="Top products by revenue" money>
              <RankedList items={PRODUCTS.map((p) => ({ key: p.key, name: p.name, label: p.name, metric: p.metric }))} format={money} ariaLabel="Top products by revenue" topN={5} shareLabel="net revenue" onSelect={setProduct} />
            </Card>
          </div>
        </section>

        <section aria-labelledby="kit-table">
          <h2 id="kit-table" className="mx-section-title">Filter chips and table</h2>
          <Card title="Shipments" padded={false} money>
            {courier ? (
              <>
                <div className="mx-kit-chips"><FilterChips chips={[...SHIPMENT_CHIPS]} value={chip} onChange={setChip} ariaLabel="Shipment status" /></div>
                <DataTable
                  caption="Shipments"
                  rows={[...visible]}
                  rowKey={(s) => s.id}
                  columns={[
                    { key: "id", header: "Order", render: (s) => <button type="button" className="mx-link-button" onClick={() => setShipment(s.id)}>{s.id}</button> },
                    { key: "city", header: "City", render: (s) => s.city },
                    { key: "status", header: "Status", render: (s) => s.status },
                    { key: "value", header: "Value", align: "end", render: (s) => money(s.value.value as number) },
                  ]}
                />
              </>
            ) : <div className="mx-card-body"><EmptyState title="Connect a courier to see this" description="Shipments come from your courier." /></div>}
          </Card>
        </section>

        <section aria-labelledby="kit-coverage">
          <h2 id="kit-coverage" className="mx-section-title">Coverage bar</h2>
          <Card title="Cost coverage" money>
            <CoverageBar coverage={{ known: 8, total: 10 }} noun="variants have a cost" actionLabel="Add costs" href="/app/settings" />
          </Card>
        </section>
      </div>

      <RowDrawer
        open={openProduct !== undefined}
        onClose={() => setProduct(null)}
        title={openProduct?.name ?? ""}
        metric={openProduct?.metric ?? FIXTURE.unknownNothing}
        format={money}
        chartLabel={`${openProduct?.name ?? "Product"}, revenue by day`}
        breakdown={openProduct?.breakdown.map(([label, value]) => ({ label, text: count(value) }))}
      />
      <RowDrawer
        open={openShipment !== undefined}
        onClose={() => setShipment(null)}
        title={`Shipment ${openShipment?.id ?? ""}`}
        metric={openShipment?.value ?? FIXTURE.unknownNothing}
        format={money}
        chartLabel="Shipment value by day"
        breakdown={openShipment ? [{ label: "City", text: openShipment.city }, { label: "Status", text: openShipment.status }] : []}
      />
    </div>
  );
}
