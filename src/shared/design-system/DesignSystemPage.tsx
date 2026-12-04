import "./tokens.css";
import "./design-system.css";
import { Badge, Button, Card, ChartFrame, DataTable, DsPageHeader, EmptyState, FilterBar, KpiTile } from "./Components";
import { DrawerDemo, Tabs } from "./Interactive";
import { ConnectCourierPrompt, PreviewDataBadge, SourceLabel, StateBadge, UnknownValue, Value } from "./ValueStates";
import type { ValueSource } from "./value-state";

const egp = (value: number) => `EGP ${value.toLocaleString("en-US")}`;
const swatches = ["--mx-canvas", "--mx-surface-muted", "--mx-border", "--mx-text", "--mx-text-muted", "--mx-sidebar-bg", "--mx-accent", "--mx-success", "--mx-warning", "--mx-danger", "--mx-chart-1", "--mx-chart-2", "--mx-chart-3", "--mx-chart-4"];
const rows = [
  { id: "1", sku: "Linen shirt", units: 124, revenue: 38_440 },
  { id: "2", sku: "Canvas tote", units: 88, revenue: 17_600 },
  { id: "3", sku: "Wool scarf", units: 41, revenue: 12_300 },
];

export function DesignSystemPage() {
  const sources: ValueSource[] = ["shopify", "bosta", "manual", "estimated"];
  return (
    <div className="mx-page" data-testid="design-system-page">
      <DsPageHeader title="Design system" description="Every component and value state used across the new Metrico screens." preview actions={<Button variant="primary">Primary action</Button>} />
      <div className="mx-stack">
        <section aria-labelledby="ds-tokens">
          <h2 id="ds-tokens" className="mx-section-title">Tokens</h2>
          <div className="mx-swatches">
            {swatches.map((token) => (
              <div className="mx-swatch" key={token}><i style={{ background: `var(${token})` }} />{token}</div>
            ))}
          </div>
        </section>

        <section aria-labelledby="ds-values">
          <h2 id="ds-values" className="mx-section-title">Value states</h2>
          <div className="mx-grid">
            <KpiTile label="Number (Shopify)" state={{ kind: "number", value: 128_450, source: "shopify" }} format={egp} />
            <KpiTile label="Number (Manual)" state={{ kind: "number", value: 9_200, source: "manual" }} format={egp} />
            <KpiTile label="Unknown" state={{ kind: "unknown" }} hint="Data should exist but is missing. Never shown as 0." />
            <KpiTile label="Missing number" state={{ kind: "number", value: null }} hint="A null value renders as Unknown." />
            <KpiTile label="Estimated" state={{ kind: "estimated", value: 4_130 }} format={egp} hint="Based on a merchant rule." />
            <KpiTile label="Assumed delivered" state={{ kind: "assumed", value: 96_000 }} format={egp} hint="No courier connected." />
            <KpiTile label="Courier-confirmed" state={{ kind: "courier-confirmed", value: 88_300 }} format={egp} hint="From Bosta." />
            <KpiTile label="Delivery rate" state={{ kind: "connect-courier" }} />
          </div>
          <div className="mx-row" style={{ marginBlockStart: "var(--mx-space-4)" }}>
            {sources.map((source) => <SourceLabel key={source} source={source} />)}
            <UnknownValue />
            <ConnectCourierPrompt />
            <PreviewDataBadge />
            <StateBadge tone="estimated">Estimated</StateBadge>
            <StateBadge tone="assumed">Assumed</StateBadge>
            <StateBadge tone="confirmed">Courier-confirmed</StateBadge>
            <Value state={{ kind: "estimated", value: 12 }} format={(n) => `${n}%`} />
          </div>
        </section>

        <section aria-labelledby="ds-badges">
          <h2 id="ds-badges" className="mx-section-title">Badges and buttons</h2>
          <div className="mx-row">
            <Badge>Neutral</Badge><Badge tone="success">Healthy</Badge><Badge tone="warning">Fatigued</Badge><Badge tone="danger">Failing</Badge><Badge tone="info">New</Badge>
            <Button variant="primary">Primary</Button><Button>Secondary</Button><Button variant="ghost">Ghost</Button>
          </div>
        </section>

        <section aria-labelledby="ds-cards">
          <h2 id="ds-cards" className="mx-section-title">Card, table, filter bar</h2>
          <Card title="Top products" actions={<Badge tone="info">Last 30 days</Badge>} padded={false}>
            <div style={{ padding: "var(--mx-space-3) var(--mx-space-4) 0" }}>
              <FilterBar>
                <select aria-label="Period" defaultValue="30"><option value="30">Last 30 days</option><option value="7">Last 7 days</option></select>
                <select aria-label="Compare" defaultValue="prev"><option value="prev">Previous period</option><option value="none">No comparison</option></select>
              </FilterBar>
            </div>
            <DataTable
              caption="Top products"
              rows={rows}
              rowKey={(r) => r.id}
              columns={[
                { key: "sku", header: "Product", render: (r) => r.sku },
                { key: "units", header: "Units", align: "end", render: (r) => r.units },
                { key: "revenue", header: "Revenue", align: "end", render: (r) => <Value state={{ kind: "number", value: r.revenue, source: "shopify" }} format={egp} /> },
              ]}
            />
          </Card>
        </section>

        <section aria-labelledby="ds-empty">
          <h2 id="ds-empty" className="mx-section-title">Empty state, tabs, drawer, chart</h2>
          <div className="mx-stack">
            <EmptyState title="No campaigns yet" description="Connect an ad platform to see campaign performance." action={<Button variant="primary">Open Connections</Button>} />
            <Tabs tabs={[{ id: "a", label: "Overview", content: <p>Overview content.</p> }, { id: "b", label: "Details", content: <p>Details content.</p> }]} />
            <div className="mx-row"><DrawerDemo /></div>
            <ChartFrame
              title="Revenue by day"
              summary="Revenue rises from 3,100 on day 1 to 5,400 on day 7."
              legend={<span><i className="mx-legend-swatch" style={{ background: "var(--mx-chart-1)" }} />Revenue</span>}
            >
              <svg viewBox="0 0 300 120" width="100%" height="160" preserveAspectRatio="none" aria-hidden="true">
                <line x1="0" y1="110" x2="300" y2="110" stroke="var(--mx-chart-grid)" />
                <polyline fill="none" stroke="var(--mx-chart-1)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" points="0,95 50,80 100,84 150,60 200,52 250,34 300,24" />
              </svg>
            </ChartFrame>
          </div>
        </section>
      </div>
    </div>
  );
}
