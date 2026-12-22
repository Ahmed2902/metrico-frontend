"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Card, DataTable, EmptyState, ProductImage, StatusDot, Value, type Column } from "@/shared/design-system";
import { CompareBars, CoverageBar, FilterChips, LineIcon, MetricCard, RankedList, TabbedCard, isUnknown } from "@/shared/design-system/kit";
import type { ProductChipId, ProductRow, ProductsBoard as Board } from "@/modules/demo-data/types";
import "./products-board.css";
import { egp } from "@/shared/lib/display-currency";

const pct1 = (n: number) => `${Number(n.toFixed(1))}%`;
const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const days = (n: number) => `${Math.round(n)} days`;
const numberOf = (n: { kind: string; value?: number | null }) => (typeof n.value === "number" ? n.value : null);

/** Row 1 (four cards, at most five rows each) and the discounts card (AHM-317). The numbers are the server's: nothing is re-ranked or recounted here. */
export function ProductsSummary({ board, onOpen, note }: { /** Whether delivery is assumed or confirmed, beside the net sales. */ note?: string; board: Board; onOpen: (id: string) => void }) {
  const adTotal = [board.adSales.matched, board.adSales.mismatched].reduce((t, m) => t + (m.value ?? 0), 0);
  const seg = (m: { value: number | null }) => (adTotal > 0 && m.value ? (m.value / adTotal) * 100 : 0);
  return (
    <div className="mx-stack" data-testid="products-summary">
      <div className="mx-prod-top" data-testid="products-row1">
        <div className="mx-card mx-prod-sales" data-testid="products-net-sales">
          <MetricCard icon={<LineIcon name="bag" />} comparison label="Net sales from products" metric={board.netSales} format={egp} note={note} money />
          <CoverageBar coverage={board.coverage} noun="products have a cost" />
        </div>
        <Card title="Top products" money>
          <div data-testid="products-top">
            <RankedList ariaLabel="Top products by net sales" format={egp} topN={5} onSelect={onOpen} items={board.top.map((p) => ({ key: p.id, name: p.title, label: p.title, metric: p.metric, leading: <ProductImage productId={p.id} title={p.title} size="sm" /> }))} />
          </div>
        </Card>
        <Card title="Sales from ads by product" money>
          <div data-testid="products-ad-sales">
            <div className="mx-stackedbar" role="img" aria-label="Sales from ads: matched to a campaign, campaign does not match">
              <span style={{ inlineSize: `${seg(board.adSales.matched)}%`, background: "var(--mx-chart-3)" }} />
              <span style={{ inlineSize: `${seg(board.adSales.mismatched)}%`, background: "var(--mx-chart-2)" }} />
            </div>
            <ul className="mx-plain mx-adsplit">
              <li data-part="matched"><span>Matched to a campaign</span><strong>{isUnknown(board.adSales.matched) ? "Unknown" : egp(board.adSales.matched.value as number)}</strong></li>
              <li data-part="mismatched"><span>Campaign does not match</span><strong>{isUnknown(board.adSales.mismatched) ? "Unknown" : egp(board.adSales.mismatched.value as number)}</strong></li>
              <li data-part="no-tag"><span>No campaign tag</span><span className="mx-unknown" data-value-state="unknown" title="Not tracked yet">Not tracked yet</span></li>
            </ul>
            <RankedList ariaLabel="Sales from ads by product" format={egp} topN={3} items={board.adSales.byProduct.map((p) => ({ key: p.id, name: p.title, label: p.title, metric: p.metric }))} />
          </div>
        </Card>
        <Card title="Stock on advertised products">
          <ul className="mx-plain mx-adstock" data-testid="products-ad-stock" aria-label="Advertised products by days of cover">
            {board.advertisedStock.map((p) => (
              <li key={p.id} data-product={p.id}>
                <button type="button" className="mx-link-button" onClick={() => onOpen(p.id)}>{p.title}</button>
                <span className="mx-note">{isUnknown(p.adSpend) ? "ad spend Unknown" : `${egp(p.adSpend.value as number)} ad spend`}</span>
                <strong>{isUnknown(p.daysOfCover) ? "Unknown" : days(p.daysOfCover.value as number)} <span className="mx-note">of cover</span></strong>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <TabbedCard
        title="Discounts"
        param="discounts"
        money
        tabs={[
          {
            id: "cost", label: "Cost",
            content: (
              <div className="mx-tabbed-pad mx-pair" data-testid="discounts-cost">
                <MetricCard comparison label="Discounts given" metric={board.discounts.given} format={egp} money />
                <MetricCard comparison label="Share of gross sales" metric={board.discounts.shareOfGross} format={pct1} money />
              </div>
            ),
          },
          {
            id: "margin", label: "With vs without",
            content: (
              <div className="mx-tabbed-pad" data-testid="discounts-margin">
                <CompareBars ariaLabel="Margin with and without a discount" format={pct1} rows={[{ key: "with", label: "Margin on discounted orders", metric: board.discounts.marginWith }, { key: "without", label: "Margin without a discount", metric: board.discounts.marginWithout }]} />
              </div>
            ),
          },
          { id: "buyers", label: "Discount buyers", content: <div className="mx-tabbed-pad" data-testid="discounts-buyers"><EmptyState title="Not available yet" description="First-time buyers from discounts, and how many came back, appear here once Metrico can follow them." /></div> },
        ]}
      />
    </div>
  );
}

type RankBy = "profit" | "revenue" | "units";

/** The explorer: rank by, search, filter chips with counts, a status dot, and a missing cost as an Add cost link, never 0. Main columns first; the rest behind "More columns". */
/** A figure for a table cell: the number as given, or Unknown. No source label inside a cell. */
const plain = (state: { kind: string; value?: number | string | null }, f: (n: number) => string): ReactNode => (state.kind === "unknown" ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : typeof state.value === "number" ? f(state.value) : <span className="mx-unknown" data-value-state="unknown">Unknown</span>);

export function ProductExplorer({ rows, board, onOpen, addCost, rowNote }: { rows: ProductRow[]; board: Board; onOpen: (id: string) => void; addCost: ReactNode; rowNote?: (p: ProductRow) => ReactNode }) {
  const [chip, setChip] = useState<ProductChipId>("all");
  const [rank, setRank] = useState<RankBy>("profit");
  const [query, setQuery] = useState("");
  const [more, setMore] = useState(false);
  const shown = useMemo(() => {
    const key = (p: ProductRow) => (rank === "units" ? p.unitsSold : rank === "revenue" ? numberOf(p.netRevenue) : numberOf(p.contribution));
    return rows
      .filter((p) => (board.tags[p.id] ?? ["all"]).includes(chip) && p.title.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => (key(b) ?? -Infinity) - (key(a) ?? -Infinity));
  }, [rows, board.tags, chip, query, rank]);
  const tone = (id: string) => { const t = board.tags[id] ?? []; return t.includes("low") ? "danger" : t.includes("high-return") ? "warning" : t.includes("stalled") ? "neutral" : "success"; };
  const statusText = (id: string) => { const t = board.tags[id] ?? []; return t.includes("low") ? "Low stock" : t.includes("high-return") ? "High return rate" : t.includes("stalled") ? "Stalled" : "Selling"; };
  const columns: Column<ProductRow>[] = [
    { key: "t", header: "Product", render: (p) => <span className="mx-pcell"><ProductImage productId={p.id} title={p.title} size="sm" /><button type="button" className="mx-link-button" onClick={() => onOpen(p.id)}>{p.title}</button>{rowNote ? rowNote(p) : null}</span> },
    { key: "u", header: "Units", align: "end", render: (p) => n0(p.unitsSold) },
    { key: "n", header: "Net revenue", align: "end", render: (p) => plain(p.netRevenue, egp) },
    { key: "c", header: "COGS", align: "end", render: (p) => (p.cogs.kind === "unknown" ? <span><span className="mx-unknown" data-value-state="unknown">Unknown</span> {addCost}</span> : plain(p.cogs, egp)) },
    { key: "rv", header: "Returns", align: "end", render: (p) => (p.returnsValue && numberOf(p.returnsValue) ? plain(p.returnsValue, egp) : <span className="mx-unknown" data-value-state="unknown">—</span>) },
    { key: "k", header: "Profit", align: "end", render: (p) => (p.contribution.kind === "unknown" ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : <span className={numberOf(p.contribution)! < 0 ? "mx-neg" : "mx-pos"}>{plain(p.contribution, egp)}</span>) },
    { key: "m", header: "Margin", align: "end", render: (p) => { const c = numberOf(p.contribution), r = numberOf(p.netRevenue); return c === null || r === null || r <= 0 ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : <span className={c < 0 ? "mx-neg" : undefined}>{pct1((c / r) * 100)}</span>; } },
    { key: "be", header: "B/E ROAS", align: "end", render: (p) => (p.breakEvenRoas ? plain(p.breakEvenRoas, (n) => `${n.toFixed(2)}×`) : <span className="mx-unknown" data-value-state="unknown">—</span>) },
    { key: "vp", header: "vs previous", align: "end", render: (p) => { const now = numberOf(p.netRevenue), before = p.revenuePrevious ? numberOf(p.revenuePrevious) : null; if (now === null || before === null || before <= 0) return <span className="mx-unknown" data-value-state="unknown">—</span>; const d = ((now - before) / before) * 100; return <span className={d >= 0 ? "mx-pos" : "mx-neg"}>{d >= 0 ? "▲" : "▼"} {pct1(Math.abs(d))}</span>; } },
    { key: "r", header: "Return rate", align: "end", render: (p) => plain(p.returnRate, (n) => pct1(n * 100)) },
    { key: "sn", header: "Stock now", align: "end", render: (p) => (p.stock.kind === "unknown" ? <span className="mx-unknown" data-value-state="unknown">Not tracked</span> : plain(p.stock, (n) => `${n.toLocaleString("en-US")} units`)) },
    { key: "s", header: "Status", render: (p) => <span className="mx-status" data-status={tone(p.id)}><StatusDot tone={tone(p.id) as "success" | "warning" | "danger" | "neutral"} /> {statusText(p.id)}</span> },
    ...(more ? [
      { key: "a", header: "Mapped ad spend", align: "end" as const, render: (p: ProductRow) => <Value state={p.mappedAdSpend} format={egp} /> },
      { key: "d", header: "Days of cover", align: "end" as const, render: (p: ProductRow) => <Value state={p.daysOfCover} format={days} /> },
    ] : []),
  ];
  return (
    <div className="mx-stack" data-testid="product-explorer">
      <div className="mx-row mx-explorer-bar">
        <label className="mx-note" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>Rank by
          <select aria-label="Rank by" value={rank} onChange={(e) => setRank(e.target.value as RankBy)}><option value="profit">Profit</option><option value="revenue">Revenue</option><option value="units">Units</option></select>
        </label>
        <input type="search" aria-label="Search products" placeholder="Search products" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button type="button" className="mx-button mx-button-ghost" aria-pressed={more} onClick={() => setMore((v) => !v)}>{more ? "Fewer columns" : "More columns"}</button>
      </div>
      <FilterChips ariaLabel="Product filters" value={chip} onChange={(id) => setChip(id as ProductChipId)} chips={board.chips.map((c) => ({ id: c.id, label: c.label, count: c.count }))} />
      <Card title="Product performance" padded={false}>
        <DataTable caption="Product performance" rows={shown} rowKey={(p) => p.id} columns={columns} empty={<EmptyState title="No products match" description="Try another filter or search." />} />
      </Card>
    </div>
  );
}
