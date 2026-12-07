"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, DataTable, Drawer, EmptyState, KpiTile, type Column } from "@/shared/design-system";
import { getValuation, type GroupBy, type GroupRow, type Valuation, type ValuationSort, type VariantRow } from "../valuation.api";
import { GROUP_LABEL, SET_COST_HREF, SLOW_LABEL, costBreakdown, coverageText, money, percent, slowRule, units, valueText } from "../valuation.model";
import { ProductImage } from "@/shared/design-system/ProductArt";
import { variantName } from "../inventory.model";

const PAGE_SIZE = 25;
const SORTS: { value: ValuationSort; label: string }[] = [{ value: "value_desc", label: "Highest value first" }, { value: "units_desc", label: "Most units first" }, { value: "title", label: "Name" }];
const unknown = (why: string | null) => <span className="mx-unknown" data-value-state="unknown" title={why ?? undefined}>Unknown</span>;
type AnyRow = VariantRow | GroupRow;
const isVariant = (r: AnyRow): r is VariantRow => "variantId" in r;
const rowKey = (r: AnyRow) => (isVariant(r) ? r.variantId : (r.productId ?? r.collectionId ?? r.title));

/* What the stock on the shelves is worth, at cost, and how much of it has a cost. A unit with no known cost is never valued at 0: the value is
   the known part, labelled partial, with the share of units it covers beside it. */
export function LiveValuation({ storeId }: { storeId: string }) {
  const [groupBy, setGroupBy] = useState<GroupBy>("variant");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<ValuationSort>("value_desc");
  const [onlySlow, setOnlySlow] = useState(false);
  const [data, setData] = useState<Valuation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState<AnyRow | null>(null);
  useEffect(() => {
    let cancelled = false;
    setError(null);
    getValuation(storeId, { groupBy, page, limit: PAGE_SIZE, search: query, sort, onlySlowMoving: onlySlow })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) { setData(null); setError(e instanceof Error ? e.message : "Could not load stock value."); } });
    return () => { cancelled = true; };
  }, [storeId, groupBy, page, query, sort, onlySlow, attempt]);

  return (
    <Card
      title="Stock value and cost coverage"
      actions={
        <div className="mx-row">
          <label className="mx-filter-field"><span>Group by</span>
            <select aria-label="Group stock value by" value={groupBy} onChange={(e) => { setGroupBy(e.target.value as GroupBy); setPage(1); }}><option value="variant">Variant</option><option value="product">Product</option><option value="collection">Collection</option></select>
          </label>
          <form className="mx-filter-field" onSubmit={(e) => { e.preventDefault(); setQuery(search); setPage(1); }}>
            <span>Search</span><input aria-label="Search stock value" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or SKU" />
          </form>
          <label className="mx-filter-field"><span>Sort</span>
            <select aria-label="Sort valuation" value={sort} onChange={(e) => { setSort(e.target.value as ValuationSort); setPage(1); }}>{SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          </label>
          <label className="mx-row" style={{ gap: "var(--mx-space-2)" }}><input type="checkbox" checked={onlySlow} onChange={(e) => { setOnlySlow(e.target.checked); setPage(1); }} /> Only slow-moving</label>
        </div>
      }
      padded={false}
    >
      <div className="mx-stack" data-testid="valuation-live">
        {error ? <EmptyState title="Could not load stock value" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <EmptyState title="Loading…" /> : <Body data={data} page={page} setPage={setPage} onOpen={setOpen} hasFilter={query !== "" || onlySlow} />}
      </div>
      <Drawer open={open !== null} onClose={() => setOpen(null)} title="Stock value">
        {open && data ? <Detail row={open} currency={data.asOf.currency} slowDays={data.slowMovingDays} /> : null}
      </Drawer>
    </Card>
  );
}

function Body({ data, page, setPage, onOpen, hasFilter }: { data: Valuation; page: number; setPage: (n: number) => void; onOpen: (r: AnyRow) => void; hasFilter: boolean }) {
  const cur = data.asOf.currency, t = data.totals, s = data.slowMoving;
  const note = coverageText(t.value, t.coverage);
  const items = data.items as AnyRow[];
  const pages = Math.max(1, Math.ceil(data.pagination.total / data.pagination.limit));
  const cols: Column<AnyRow>[] = [
    { key: "n", header: GROUP_LABEL[data.groupBy], render: (r) => (isVariant(r) ? <span className="mx-pcell"><ProductImage size="sm" productId={r.product.id} title={r.product.title} src={r.product.imageUrl} /><span className="mx-pcell-text"><button type="button" className="mx-link-button" onClick={() => onOpen(r)} data-testid={`value-${r.variantId}`}>{variantName(r)}</button>{r.variant.sku ? <span className="mx-pcell-sub">SKU {r.variant.sku}</span> : null}</span></span> : <button type="button" className="mx-link-button" onClick={() => onOpen(r)} data-testid={`value-${rowKey(r)}`}>{r.title}</button>) },
    { key: "u", header: "Units", align: "end", render: (r) => (isVariant(r) ? (r.stock.state === "KNOWN" ? units(r.stock.units) : unknown(r.stock.reason)) : units(r.units)) },
    { key: "c", header: "Cost each", align: "end", render: (r) => (isVariant(r) ? (r.unitCost.amount === null ? unknown(r.unitCost.reason) : money(r.unitCost.amount, r.unitCost.currency ?? cur)) : <span className="mx-note">n/a</span>) },
    { key: "v", header: "Value at cost", align: "end", render: (r) => { const v = isVariant(r) ? r.value : r.value; const text = valueText(v, cur); return v.amount === null ? unknown(isVariant(r) ? r.value.reason : coverageText(r.value, r.coverage)) : <span data-state={v.state}>{text}{!isVariant(r) && r.value.state === "PARTIAL" ? <span className="mx-note" style={{ display: "block" }}>{percent(r.coverage.unitCoverage)} of units have a cost</span> : null}</span>; } },
    { key: "s", header: "Slow-moving", render: (r) => (isVariant(r) ? (r.slowMoving ? <Badge tone={SLOW_LABEL[r.slowMoving.state].tone}>{SLOW_LABEL[r.slowMoving.state].label}</Badge> : <span className="mx-note">n/a</span>) : r.slowMoving.variants > 0 ? <Badge tone="warning">{r.slowMoving.variants} slow</Badge> : <span className="mx-note">None</span>) },
  ];
  return (
    <>
      <p className="mx-note" style={{ margin: "var(--mx-space-3) var(--mx-space-3) 0" }}>Real stock from Shopify at the cost Metrico uses for profit. Only stock at counted locations is valued.</p>
      <section aria-label="Totals" className="mx-grid" style={{ padding: "0 var(--mx-space-3)" }} data-testid="valuation-totals">
        <KpiTile label="Stock value at cost" state={t.value.amount === null ? { kind: "unknown" } : { kind: "number", value: t.value.amount }} format={(n) => (t.value.state === "PARTIAL" ? `At least ${money(n, cur)}` : money(n, cur))} hint={t.value.state === "PARTIAL" ? "Partial: some units have no cost" : undefined} />
        <KpiTile label="Units in stock" state={{ kind: "number", value: t.units }} hint={`${units(t.variants)} variants`} />
        <KpiTile label="Units with a known cost" state={t.coverage.unitCoverage === null ? { kind: "unknown" } : { kind: "number", value: t.coverage.unitCoverage }} format={percent} hint={`${units(t.coverage.unitsKnownCost)} of ${units(t.units)} units`} />
        <KpiTile label="Oversold variants" state={{ kind: "number", value: t.oversoldVariants }} hint="Hold no units, so they are not valued" />
      </section>
      {note ? (
        <p className="mx-note" style={{ margin: "0 var(--mx-space-3)" }} role="status" data-testid="valuation-coverage"><Badge tone="warning">{t.value.state === "UNKNOWN" ? "Unknown" : "Partial"}</Badge> {note} <Link className="mx-card-link" href={SET_COST_HREF}>Set the missing costs</Link></p>
      ) : null}
      {t.coverage.variantsStockUnknown > 0 ? <p className="mx-note" style={{ margin: "0 var(--mx-space-3)" }} data-testid="valuation-stock-unknown">{units(t.coverage.variantsStockUnknown)} variants have no stock count (not tracked, or only at locations that do not count). They are not valued.</p> : null}

      <section aria-label="Slow-moving stock" style={{ padding: "0 var(--mx-space-3)" }} data-testid="valuation-slow">
        <h3 className="mx-section-title" style={{ margin: 0 }}>Slow-moving stock</h3>
        <p className="mx-note" style={{ margin: 0 }}>{slowRule(s.days)} The number of days is a store setting, under lead time and supplier.</p>
        <dl className="mx-finding-meta">
          <div><dt>Slow-moving value</dt><dd data-testid="slow-value">{money(s.value, cur)}{s.shareOfValue !== null ? <span className="mx-note"> · {percent(s.shareOfValue)} of stock value</span> : null}</dd></div>
          <div><dt>Slow-moving units</dt><dd>{units(s.units)}</dd></div>
          <div><dt>Slow-moving variants</dt><dd>{units(s.variants)}</dd></div>
          <div><dt>Not enough history</dt><dd data-testid="slow-unclassified">{units(s.unclassifiedUnits)} units{s.unclassifiedUnits > 0 ? ` · ${money(s.unclassifiedValue, cur)}` : ""} <span className="mx-note">(not counted as slow-moving)</span></dd></div>
        </dl>
        {t.value.state !== "KNOWN" ? <p className="mx-note" style={{ margin: 0 }}>Slow-moving value counts only units with a known cost.</p> : null}
      </section>

      <DataTable caption="Stock value" rows={items} rowKey={rowKey} columns={cols} empty={<EmptyState title="Nothing to show" description={hasFilter ? "Try a different search, or clear the slow-moving filter." : "No stock has synced from Shopify yet."} />} />
      {data.groupBy === "collection" ? <p className="mx-note" style={{ margin: "0 var(--mx-space-3)" }} data-testid="collection-note">A product in several collections counts in each of them, so collection values do not add up to the total.</p> : null}
      {data.truncated ? <p className="mx-note" style={{ margin: "0 var(--mx-space-3)" }} data-testid="valuation-truncated">{data.truncated.hint} ({units(data.truncated.shown)} of {units(data.truncated.total)}.)</p> : null}
      {pages > 1 ? (
        <div className="mx-row mx-pager" role="navigation" aria-label="Stock value pages" data-testid="valuation-pager">
          <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="mx-note">Page {data.pagination.page} of {pages} · {units(data.pagination.total)} rows</span>
          <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      ) : null}
      <ul className="mx-plain" aria-label="About these numbers" style={{ padding: "0 var(--mx-space-3) var(--mx-space-3)" }}>{data.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul>
    </>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <div><dt>{label}</dt><dd>{children}</dd></div>;

/** Every field of a valuation row, variant or group. */
function Detail({ row, currency, slowDays }: { row: AnyRow; currency: string; slowDays: number }) {
  if (!isVariant(row)) {
    const note = coverageText(row.value, row.coverage);
    return (
      <div className="mx-stack" data-testid="valuation-drawer">
        <h3 className="mx-section-title">{row.title}{row.status ? <> <Badge tone="neutral">{row.status.toLowerCase()}</Badge></> : null}</h3>
        <dl className="mx-finding-meta">
          <Row label="Variants">{units(row.variants)}</Row>
          <Row label="Units in stock">{units(row.units)}</Row>
          <Row label="Value at cost">{row.value.amount === null ? unknown(note) : valueText(row.value, currency)}</Row>
          <Row label="Units with a known cost">{percent(row.coverage.unitCoverage)}</Row>
          <Row label="Units with a known cost (count)">{units(row.coverage.unitsKnownCost)}</Row>
          <Row label="Units with no cost">{units(row.coverage.unitsUnknownCost)}</Row>
          <Row label="Variants with no stock count">{units(row.coverage.variantsStockUnknown)}</Row>
        </dl>
        {note ? <p className="mx-note" style={{ margin: 0 }}>{note} <Link className="mx-card-link" href={SET_COST_HREF}>Set the missing costs</Link></p> : null}
        <section aria-label="Slow-moving"><h4 style={{ margin: 0 }}>Slow-moving ({slowRule(row.slowMoving.days ?? slowDays)})</h4>
          <dl className="mx-finding-meta">
            <Row label="Slow-moving variants">{units(row.slowMoving.variants)}</Row>
            <Row label="Slow-moving units">{units(row.slowMoving.units)}</Row>
            <Row label="Slow-moving value">{money(row.slowMoving.value, currency)}</Row>
            <Row label="Not enough history: units">{units(row.slowMoving.unclassifiedUnits)}</Row>
            <Row label="Not enough history: value">{money(row.slowMoving.unclassifiedValue, currency)}</Row>
          </dl>
        </section>
      </div>
    );
  }
  const st = row.stock, u = row.unitCost, cur = u.currency ?? currency, parts = costBreakdown(u, currency);
  return (
    <div className="mx-stack" data-testid="valuation-drawer">
      <section aria-label="Variant">
        <h3 className="mx-section-title">{variantName(row)}</h3>
        <dl className="mx-finding-meta">
          <Row label="SKU">{row.variant.sku ?? <span className="mx-note">Not recorded</span>}</Row>
          <Row label="Product status">{row.product.status.toLowerCase()}</Row>
        </dl>
      </section>
      <section aria-label="Stock" data-testid="valuation-stock">
        <h3 className="mx-section-title">Stock</h3>
        {st.state === "UNKNOWN" ? <p className="mx-note" style={{ margin: 0 }} data-testid="valuation-no-count">No stock count, so it is not valued: {st.reason}</p> : (
          <dl className="mx-finding-meta">
            <Row label="Available">{units(st.available)}{st.oversold ? <> <Badge tone="danger">Oversold</Badge></> : null}</Row>
            <Row label="Units valued">{units(st.units)}</Row>
          </dl>
        )}
        {st.state === "KNOWN" && st.oversold ? <p className="mx-note" style={{ margin: 0 }}>Oversold variants hold no units, so nothing is valued.</p> : null}
      </section>
      <section aria-label="Cost" data-testid="valuation-cost">
        <h3 className="mx-section-title">Cost of one unit</h3>
        {u.amount === null ? <p className="mx-note" style={{ margin: 0 }}>Unknown: {u.reason ?? "no cost is set."} <Link className="mx-card-link" href={SET_COST_HREF}>Set the cost</Link></p> : (
          <>
            <dl className="mx-finding-meta">
              <Row label="Cost each">{money(u.amount, cur)}</Row>
              <Row label="Where it comes from">{u.source === "MANUAL" ? "Set in Metrico" : u.source === "SHOPIFY" ? "Shopify" : <span className="mx-note">Not recorded</span>}</Row>
              {parts.map((p) => <Row key={p.label} label={p.label}>{p.text}</Row>)}
            </dl>
            <p className="mx-note" style={{ margin: 0 }}>Same cost profit uses: the Metrico override if there is one, else the Shopify cost, plus custom per-unit costs.</p>
          </>
        )}
      </section>
      <section aria-label="Value" data-testid="valuation-value">
        <h3 className="mx-section-title">Value at cost</h3>
        <p style={{ margin: 0 }}>{row.value.amount === null ? <>{unknown(row.value.reason)} <span className="mx-note">{row.value.reason}</span></> : money(row.value.amount, cur)}</p>
      </section>
      <section aria-label="Sales speed" data-testid="valuation-cover">
        <h3 className="mx-section-title">How fast it sells</h3>
        <dl className="mx-finding-meta">
          <Row label="Days of cover">{row.cover.daysOfCover === null ? unknown(row.slowMoving?.reason ?? null) : `${row.cover.daysOfCover.toLocaleString("en-US", { maximumFractionDigits: 1 })} days`}</Row>
          <Row label="Sells per day">{row.cover.unitsPerDay === null ? unknown(null) : `${row.cover.unitsPerDay.toLocaleString("en-US", { maximumFractionDigits: 2 })}/day`}</Row>
          <Row label="Forecast state">{row.cover.forecastState.replace(/_/g, " ").toLowerCase()}</Row>
          <Row label="Slow-moving">{row.slowMoving ? <><Badge tone={SLOW_LABEL[row.slowMoving.state].tone}>{SLOW_LABEL[row.slowMoving.state].label}</Badge>{row.slowMoving.reason ? <span className="mx-note"> {row.slowMoving.reason}</span> : null}</> : <span className="mx-note">Not judged: no units in stock</span>}</Row>
        </dl>
        <p className="mx-note" style={{ margin: 0 }}>{slowRule(row.slowMoving?.thresholdDays ?? slowDays)}</p>
      </section>
    </div>
  );
}
