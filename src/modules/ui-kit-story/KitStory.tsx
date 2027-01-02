"use client";

import { useState } from "react";
import { Card, DataTable, DsPageHeader, EmptyState } from "@/shared/design-system";
import {
  CollapsibleSection, CompareChart, CoverageBar, EmptyChart, IncompleteNote, DonutCard, FilterChips, HeroTabStrip, MetricCard, MetricGrid, RankedList, RowDrawer, TabbedCard, useUrlChoice, type HeroItem,
} from "@/shared/design-system/kit";
import { useWorkspaceTheme } from "@/modules/shell/workspace-theme";
import { count, FIXTURE, money, OUTCOMES, percent, PRODUCTS, SHIPMENTS, SHIPMENT_CHIPS } from "./fixtures";

/* The story page for the AHM-315 kit: every component on fixtures in the shape the backend returns, with a courier switch and a theme switch.
   Hero numbers first, then charts and ranked lists, tables last. Compact: at most five hero numbers, eight KPI cards (four to a row), one idea per card,
   and the lower sections start collapsed on a phone. */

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
  ];
  const openProduct = PRODUCTS.find((p) => p.key === product);
  const openShipment = SHIPMENTS.find((s) => s.id === shipment);
  const visible = SHIPMENTS.filter((s) => chip === "all" || s.status === chip);

  return (
    <div className="mx-page mx-kit" data-testid="kit-story" data-mode={mode}>
      <DsPageHeader title="UI kit: richer cards" description="Shared components on fixtures in the backend's metric shape." preview />
      <div className="mx-kit-controls" role="group" aria-label="Story controls">
        <div className="mx-kit-switch" role="radiogroup" aria-label="Courier mode">
          {MODES.map((m) => <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}>{m === "courier" ? "With courier" : "Without courier"}</button>)}
        </div>
        <div className="mx-kit-switch" role="radiogroup" aria-label="Theme">
          {(["light", "dark"] as const).map((t) => <button key={t} type="button" role="radio" aria-checked={theme === t} onClick={() => setTheme(t)}>{t === "light" ? "Light" : "Dark"}</button>)}
        </div>
      </div>

      <div className="mx-stack">
        <CollapsibleSection id="kit-hero" index={0} title="Hero tab strip">
          <HeroTabStrip items={hero} ariaLabel="Headline numbers" courierConnected={courier}>
            {(item) => (
              <div data-testid="hero-panel" data-metric={item.id}>
                {item.metric.series ? <CompareChart series={item.metric.series} format={item.format} height={150} ariaLabel={`${item.label}, by day, against the previous period`} /> : null}
              </div>
            )}
          </HeroTabStrip>
        </CollapsibleSection>

        <CollapsibleSection id="kit-cards" index={1} title="KPI cards">
          <MetricGrid ariaLabel="KPI cards">
            <MetricCard label="Net revenue" metric={FIXTURE.netRevenue} format={money} money />
            <MetricCard label="Ad spend" metric={FIXTURE.adSpend} format={money} shareLabel="net revenue" money />
            <MetricCard label="Shipping cost" metric={FIXTURE.shippingCost} format={money} shareLabel="net revenue" money />
            <MetricCard label="Orders" metric={FIXTURE.orders} format={count} />
            <MetricCard label="Revenue, new store" metric={FIXTURE.newStoreRevenue} format={money} money />
            <MetricCard label="Contribution" metric={FIXTURE.contribution} format={money} shareLabel="net revenue" money />
            <MetricCard label="Payment fees" metric={FIXTURE.paymentFees} format={money} money unknownReason="8 of 10 gateways report a fee" />
            <MetricCard label="Return rate" metric={FIXTURE.returnRate} format={percent} courierOnly courierConnected={courier} />
            <MetricCard label="COD collected" metric={FIXTURE.codCollected} format={money} courierOnly courierConnected={courier} money />
            <MetricCard label="Refunds" metric={FIXTURE.unknownNothing} format={money} money unknownReason="Not synced yet" />
          </MetricGrid>
        </CollapsibleSection>

        <CollapsibleSection id="kit-tabbed" index={2} title="Tabbed card">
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
        </CollapsibleSection>

        <CollapsibleSection id="kit-charts" index={3} title="This period against the previous period">
          <div className="mx-kit-two">
            <Card title="Net revenue, bars" money><CompareChart series={FIXTURE.netRevenue.series!} format={money} ariaLabel="Net revenue by day, bars" /></Card>
            <Card title="Net revenue, some days not complete" money>
              <CompareChart series={{ ...FIXTURE.netRevenue.series!, current: FIXTURE.netRevenue.series!.current.map((p, i) => (i % 5 === 3 ? { ...p, value: null, knownValue: p.value === null ? null : p.value * 0.6 } : p)) }} format={money} ariaLabel="Net revenue by day, some days not complete" />
              <IncompleteNote links={false} items={[{ id: "cogs", text: "Product costs: missing on 12 of 40 products in your orders.", fix: null }]} />
            </Card>
            <Card title="A graph with no figures" money><EmptyChart from="2026-12-01" to="2026-12-14" text="No figures for these dates yet." /></Card>
            <Card title="Ad spend, line" money><CompareChart mode="line" series={FIXTURE.adSpend.series!} format={money} ariaLabel="Ad spend by day, line" /></Card>
          </div>
        </CollapsibleSection>

        <CollapsibleSection id="kit-donut" index={4} title="Donut with legend and ranked list">
          <div className="mx-kit-two">
            <Card title="Delivery outcomes">
              {courier ? <DonutCard items={OUTCOMES} centerValue="1,204" centerLabel="orders" ariaLabel="Delivery outcomes" formatValue={count} /> : <EmptyState title="Connect a courier to see this" description="Delivery outcomes come from your courier." />}
            </Card>
            <Card title="Top products by revenue" money>
              <RankedList items={PRODUCTS.map((p) => ({ key: p.key, name: p.name, label: p.name, metric: p.metric }))} format={money} ariaLabel="Top products by revenue" topN={5} shareLabel="net revenue" onSelect={setProduct} />
            </Card>
          </div>
        </CollapsibleSection>

        <CollapsibleSection id="kit-table" index={5} title="Filter chips and table">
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
        </CollapsibleSection>

        <CollapsibleSection id="kit-coverage" index={6} title="Coverage bar">
          <Card title="Cost coverage" money>
            <CoverageBar coverage={{ known: 8, total: 10 }} noun="variants have a cost" actionLabel="Add costs" href="/app/settings" />
          </Card>
        </CollapsibleSection>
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
