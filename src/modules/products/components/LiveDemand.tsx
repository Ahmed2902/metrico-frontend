"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, DataTable, Drawer, EmptyState, type Column } from "@/shared/design-system";
import { formatStoreDate } from "@/shared/lib/store-time";
import { DEMAND_WINDOWS, getDemand, getDemandItem, type DemandDay, type DemandDetail, type DemandItem, type DemandList, type DemandSort, type DemandWindow } from "../demand.api";
import { STOCK_DAY, TIMING_LABEL, VELOCITY_STATE, hasCaveat, outOfStockDays, unitsText, velocityText } from "../demand.model";
import { ProductImage } from "@/shared/design-system/ProductArt";
import { STATE_LABEL, units, variantName } from "../inventory.model";

const PAGE_SIZE = 25;
const SORTS: { value: DemandSort; label: string }[] = [{ value: "units28_desc", label: "Most ordered, 28 days" }, { value: "units90_desc", label: "Most ordered, 90 days" }, { value: "title", label: "Product name" }];
const unknown = (why: string | null) => <span className="mx-unknown" data-value-state="unknown" title={why ?? undefined}>Unknown</span>;
const needsCourier = <span className="mx-connect-courier" data-value-state="connect-courier">Needs a courier</span>;

/* How fast each variant sells. Velocity leaves out the days a variant was out of stock, so a stock-out does not look like low demand.
   Seasonality is the merchant's own calendar, as context only: Metrico applies no automatic seasonal model. */
export function LiveDemand({ storeId, timeZone }: { storeId: string; timeZone: string }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<DemandSort>("units28_desc");
  const [all, setAll] = useState(false);
  const [data, setData] = useState<DemandList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setError(null);
    getDemand(storeId, { page, limit: PAGE_SIZE, search: query, sort, includeNoDemand: all })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) { setData(null); setError(e instanceof Error ? e.message : "Could not load demand."); } });
    return () => { cancelled = true; };
  }, [storeId, page, query, sort, all, attempt]);

  return (
    <Card
      title="Demand and sales speed"
      actions={
        <div className="mx-row">
          <form className="mx-filter-field" onSubmit={(e) => { e.preventDefault(); setQuery(search); setPage(1); }}>
            <span>Search</span><input aria-label="Search demand" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Product, variant or SKU" />
          </form>
          <label className="mx-filter-field"><span>Sort</span>
            <select aria-label="Sort demand" value={sort} onChange={(e) => { setSort(e.target.value as DemandSort); setPage(1); }}>{SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          </label>
          <label className="mx-row" style={{ gap: "var(--mx-space-2)" }}><input type="checkbox" checked={all} onChange={(e) => { setAll(e.target.checked); setPage(1); }} /> Include variants with no orders</label>
        </div>
      }
      padded={false}
    >
      <div className="mx-stack" data-testid="demand-live">
        {error ? <EmptyState title="Could not load demand" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <EmptyState title="Loading…" /> : <DemandBody data={data} page={page} setPage={setPage} onOpen={setOpenId} timeZone={timeZone} hasFilter={query !== ""} />}
      </div>
      <Drawer open={openId !== null} onClose={() => setOpenId(null)} title="Demand">
        {openId ? <DemandPanel key={`${storeId}:${openId}`} storeId={storeId} variantId={openId} timeZone={timeZone} /> : null}
      </Drawer>
    </Card>
  );
}

function VelocityCell({ v }: { v: DemandItem["velocity"][DemandWindow] }) {
  return (
    <span>
      {v.unitsPerDay === null ? unknown(v.reason) : velocityText(v)}
      {hasCaveat(v) ? <span className="mx-note" style={{ display: "block" }} title={v.reason ?? undefined}>{VELOCITY_STATE[v.state].label}</span> : null}
    </span>
  );
}

function DemandBody({ data, page, setPage, onOpen, timeZone, hasFilter }: { data: DemandList; page: number; setPage: (n: number) => void; onOpen: (id: string) => void; timeZone: string; hasFilter: boolean }) {
  const pages = Math.max(1, Math.ceil(data.pagination.total / data.pagination.limit));
  const cols: Column<DemandItem>[] = [
    { key: "p", header: "Product", render: (i) => <span className="mx-pcell"><ProductImage size="sm" productId={i.product.id} title={i.product.title} src={i.product.imageUrl} /><span className="mx-pcell-text"><button type="button" className="mx-link-button" onClick={() => onOpen(i.variantId)} data-testid={`demand-${i.variantId}`}>{variantName(i)}</button>{i.variant.sku ? <span className="mx-pcell-sub">SKU {i.variant.sku}</span> : null}</span></span> },
    { key: "u7", header: "Ordered, 7 days", align: "end", render: (i) => unitsText(i.demand["7"].units) },
    { key: "u28", header: "Ordered, 28 days", align: "end", render: (i) => unitsText(i.demand["28"].units) },
    { key: "u90", header: "Ordered, 90 days", align: "end", render: (i) => unitsText(i.demand["90"].units) },
    { key: "v", header: "Sells per day (28 days)", align: "end", render: (i) => <VelocityCell v={i.velocity["28"]} /> },
    { key: "r", header: "Refused, 28 days", align: "end", render: (i) => (i.demand["28"].refusedUnits === null ? needsCourier : unitsText(i.demand["28"].refusedUnits)) },
    { key: "s", header: "Stock now", align: "end", render: (i) => (i.stock.counted ? units(i.stock.counted.available) : unknown(i.stock.reason)) },
  ];
  return (
    <>
      <p className="mx-note" style={{ margin: "var(--mx-space-3) var(--mx-space-3) 0" }}>Real orders from Shopify, up to {formatStoreDate(data.range.to, timeZone, { month: "short", day: "numeric" })} (windows end yesterday). Days a variant was out of stock are left out of the per-day rate. Refunded and refused units still count as demand.</p>
      <p className="mx-note" style={{ margin: "0 var(--mx-space-3)" }} data-testid="demand-courier">{data.courier.note}</p>
      <DataTable caption="Demand by variant" rows={data.items} rowKey={(i) => i.variantId} columns={cols} empty={<EmptyState title="No variants with orders" description={hasFilter ? "Try a different search." : "No variant was ordered in the last 90 days. Include variants with no orders to see them all."} />} />
      {pages > 1 ? (
        <div className="mx-row mx-pager" role="navigation" aria-label="Demand pages" data-testid="demand-pager">
          <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="mx-note">Page {data.pagination.page} of {pages} · {unitsText(data.pagination.total)} variants</span>
          <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      ) : null}
      <Seasonality items={data.seasonality.items} label={data.seasonality.label} timeZone={timeZone} />
      <ul className="mx-plain" aria-label="About these numbers" style={{ padding: "0 var(--mx-space-3) var(--mx-space-3)" }}>{data.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul>
    </>
  );
}

function Seasonality({ items, label, timeZone }: { items: DemandList["seasonality"]["items"]; label: string; timeZone: string }) {
  return (
    <section aria-label="Seasonality" data-testid="demand-seasonality" style={{ padding: "0 var(--mx-space-3)" }}>
      <h3 className="mx-section-title" style={{ margin: 0 }}>Seasons that may explain these numbers</h3>
      <p className="mx-note" style={{ margin: 0 }}>{label}. Metrico does not adjust any figure for them.</p>
      {items.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No season in your Business Brain overlaps these 90 days or starts within 60 days.</p> : (
        <ul className="mx-plain">
          {items.map((s) => (
            <li key={s.id} data-timing={s.timing}><strong>{s.name}</strong> <Badge tone={s.timing === "ACTIVE" ? "info" : "neutral"}>{TIMING_LABEL[s.timing]}</Badge> <span className="mx-note">{formatStoreDate(s.startDate, timeZone, { month: "short", day: "numeric" })} to {formatStoreDate(s.endDate, timeZone, { month: "short", day: "numeric" })}{s.expectedEffect ? ` · ${s.expectedEffect}` : ""}</span></li>
          ))}
        </ul>
      )}
    </section>
  );
}

const DAY_COLOR: Record<DemandDay["stock"], string> = { IN_STOCK: "var(--mx-chart-1)", OUT_OF_STOCK: "var(--mx-warning)", UNKNOWN: "var(--mx-chart-3)", UNTRACKED: "var(--mx-chart-3)" };

/** Units ordered each day. A day the variant was out of stock is amber and a dotted slot: nothing could be bought, so it is not a low-demand day. */
function DailyBars({ days, timeZone }: { days: DemandDay[]; timeZone: string }) {
  const max = Math.max(1, ...days.map((d) => d.units));
  const label = (d: DemandDay) => `${formatStoreDate(d.date, timeZone, { weekday: "short", month: "short", day: "numeric" })}: ${unitsText(d.units)} ordered · ${STOCK_DAY[d.stock].toLowerCase()}`;
  return (
    <div className="mx-stack" style={{ gap: "var(--mx-space-1)" }}>
      <div role="img" aria-label={`Units ordered per day over ${days.length} days. ${outOfStockDays(days)} days were out of stock.`} data-testid="demand-daily" style={{ display: "flex", alignItems: "flex-end", gap: 1, blockSize: 120 }}>
        {days.map((d) => d.stock === "OUT_OF_STOCK"
          ? <span key={d.date} title={label(d)} data-stock="OUT_OF_STOCK" style={{ flex: 1, minInlineSize: 1, blockSize: 14, border: "1px dashed var(--mx-warning)", borderRadius: 2 }} />
          : <span key={d.date} title={label(d)} data-stock={d.stock} style={{ flex: 1, minInlineSize: 1, blockSize: d.units === 0 ? 2 : `${Math.max(4, (d.units / max) * 100)}%`, background: DAY_COLOR[d.stock], borderRadius: 2 }} />)}
      </div>
      <p className="mx-note" style={{ margin: 0 }}>Dotted amber = out of stock that day (nothing could be bought, so it is left out of the rate). Grey = stock was not known.</p>
    </div>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <div><dt>{label}</dt><dd>{children}</dd></div>;

/** Everything the variant demand endpoint returns. */
function DemandPanel({ storeId, variantId, timeZone }: { storeId: string; variantId: string; timeZone: string }) {
  const [d, setD] = useState<DemandDetail | null>(null);
  const [error, setError] = useState<{ message: string; missing: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setD(null); setError(null);
    getDemandItem(storeId, variantId)
      .then((r) => { if (!cancelled) setD(r); })
      .catch((e: unknown) => { if (!cancelled) setError({ message: e instanceof Error ? e.message : "Could not load this variant.", missing: typeof e === "object" && e !== null && (e as { status?: number }).status === 404 }); });
    return () => { cancelled = true; };
  }, [storeId, variantId, attempt]);
  if (error) return error.missing ? <EmptyState title="This variant was not found" description="It may have been deleted in Shopify." /> : <EmptyState title="Could not load this variant" description={error.message} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!d) return <EmptyState title="Loading…" />;
  const it = d.item, st = it.stock;
  return (
    <div className="mx-stack" data-testid="demand-drawer">
      <section aria-label="Variant">
        <h3 className="mx-section-title">{variantName(it)}</h3>
        <dl className="mx-finding-meta">
          <Row label="SKU">{it.variant.sku ?? <span className="mx-note">Not recorded</span>}</Row>
          <Row label="Tracked by Shopify">{it.tracked ? "Yes" : "No"}</Row>
          <Row label="Stock now">{st.counted ? <>{units(st.counted.available)} available{st.oversold ? <> <Badge tone="danger">Oversold</Badge></> : null}</> : unknown(st.reason)}</Row>
          <Row label="Stock status"><Badge tone={STATE_LABEL[st.state].tone}>{STATE_LABEL[st.state].text}</Badge></Row>
        </dl>
        {st.state !== "KNOWN" ? <p className="mx-note" style={{ margin: 0 }}>Unknown: {st.reason}</p> : null}
      </section>

      <section aria-label="Windows" data-testid="demand-windows">
        <h3 className="mx-section-title">Demand and sales speed</h3>
        <p className="mx-note" style={{ margin: 0 }}>{d.courier.note}</p>
        {DEMAND_WINDOWS.map((w) => {
          const dm = it.demand[w], v = it.velocity[w];
          return (
            <div key={w} className="mx-stack" data-testid={`window-${w}`} data-state={v.state}>
              <h4 style={{ margin: 0 }}>Last {dm.days} days <span className="mx-note">{formatStoreDate(dm.from, timeZone, { month: "short", day: "numeric" })} to {formatStoreDate(dm.to, timeZone, { month: "short", day: "numeric" })}</span></h4>
              <dl className="mx-finding-meta">
                <Row label="Units ordered">{unitsText(dm.units)}</Row>
                <Row label="Refunded units">{unitsText(dm.refundedUnits)}</Row>
                <Row label="Refused units">{dm.refusedUnits === null ? needsCourier : unitsText(dm.refusedUnits)}</Row>
                <Row label="Sells per day">{v.unitsPerDay === null ? unknown(v.reason) : velocityText(v)}</Row>
                <Row label="Days counted">{unitsText(v.daysCounted)}</Row>
                <Row label="Out-of-stock days left out">{unitsText(v.daysOutOfStock)}</Row>
                <Row label="Days stock was not known">{unitsText(v.daysUnknown)}</Row>
                <Row label="Units on counted days">{unitsText(v.unitsCounted)}</Row>
              </dl>
              <p className="mx-note" style={{ margin: 0 }}><Badge tone={VELOCITY_STATE[v.state].tone}>{VELOCITY_STATE[v.state].label}</Badge>{v.reason ? ` ${v.reason}` : ""}</p>
            </div>
          );
        })}
      </section>

      <section aria-label="Daily" data-testid="demand-history">
        <h3 className="mx-section-title">Day by day, last {it.daily.length} days</h3>
        {it.daily.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No daily figures were returned.</p> : (
          <>
            <DailyBars days={it.daily} timeZone={timeZone} />
            <p className="mx-note" style={{ margin: 0 }} data-testid="demand-daily-summary">{outOfStockDays(it.daily)} of {it.daily.length} days were out of stock.</p>
            <details>
              <summary>Every day</summary>
              <DataTable caption="Demand by day" rows={it.daily} rowKey={(x) => x.date} columns={[
                { key: "d", header: "Day", render: (x) => formatStoreDate(x.date, timeZone, { month: "short", day: "numeric" }) },
                { key: "u", header: "Ordered", align: "end", render: (x) => unitsText(x.units) },
                { key: "f", header: "Refunded", align: "end", render: (x) => unitsText(x.refundedUnits) },
                { key: "r", header: "Refused", align: "end", render: (x) => (x.refusedUnits === null ? needsCourier : unitsText(x.refusedUnits)) },
                { key: "s", header: "Stock", render: (x) => STOCK_DAY[x.stock] },
                { key: "a", header: "Available", align: "end", render: (x) => (x.available === null ? unknown("Stock was not known on this day") : units(x.available)) },
              ]} />
            </details>
          </>
        )}
      </section>

      <Seasonality items={d.seasonality.items} label={d.seasonality.label} timeZone={timeZone} />
      <ul className="mx-plain" aria-label="About these numbers">{d.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul>
    </div>
  );
}
