"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, DataTable, Drawer, EmptyState, type Column } from "@/shared/design-system";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getForecast, getForecastItem, type ForecastDetail, type ForecastItem, type ForecastList, type ForecastSort } from "../forecast.api";
import { CONFIDENCE, SOURCE_BADGE, STATE, STATUS_FILTERS, days, filterCount, noDateText, perDay, rowBadge, startingValuesNote, units } from "../forecast.model";
import { TIMING_LABEL } from "../demand.model";
import { ProductImage } from "@/shared/design-system/ProductArt";
import { variantName } from "../inventory.model";

const PAGE_SIZE = 25;
const SORTS: { value: ForecastSort; label: string }[] = [{ value: "urgency", label: "Most urgent first" }, { value: "days_of_cover_asc", label: "Fewest days of cover" }, { value: "units28_desc", label: "Most ordered, 28 days" }, { value: "title", label: "Product name" }];
const unknown = (why: string | null) => <span className="mx-unknown" data-value-state="unknown" title={why ?? undefined}>Unknown</span>;

/* When each variant will run out and when to reorder. Built from your real sales speed (stock-out days left out) and the lead time that
   applies to it. The date counts available stock only: Shopify does not say when incoming units arrive. Not a promise: a level of confidence
   with reasons, and no seasonal model. */
export function LiveForecast({ storeId, timeZone, onOpenPlanning, initialVariantId = null }: { storeId: string; timeZone: string; onOpenPlanning: () => void; /** A variant to open straight away, from a link on a finding. */ initialVariantId?: string | null }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [sort, setSort] = useState<ForecastSort>("urgency");
  const [all, setAll] = useState(false);
  const [data, setData] = useState<ForecastList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [openId, setOpenId] = useState<string | null>(initialVariantId);
  useEffect(() => {
    let cancelled = false;
    setError(null);
    getForecast(storeId, { page, limit: PAGE_SIZE, search: query, status: status as never, sort, includeNoDemand: all })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) { setData(null); setError(e instanceof Error ? e.message : "Could not load the forecast."); } });
    return () => { cancelled = true; };
  }, [storeId, page, query, status, sort, all, attempt]);

  const date = (d: string | null, f: ForecastItem["forecast"]) => (d ? formatStoreDate(d, timeZone, { month: "short", day: "numeric" }) : <span className="mx-note" title={f.reason ?? undefined}>{noDateText(f)}</span>);
  const cols: Column<ForecastItem>[] = [
    { key: "p", header: "Product", render: (i) => <span className="mx-pcell"><ProductImage size="sm" productId={i.product.id} title={i.product.title} src={i.product.imageUrl} /><span className="mx-pcell-text"><button type="button" className="mx-link-button" onClick={() => setOpenId(i.variantId)} data-testid={`forecast-${i.variantId}`}>{variantName(i)}</button>{i.variant.sku ? <span className="mx-pcell-sub">SKU {i.variant.sku}</span> : null}</span></span> },
    { key: "s", header: "Status", render: (i) => { const b = rowBadge(i.forecast); return <span><Badge tone={b.tone}>{b.label}</Badge>{i.forecast.stockOutBeforeRestock ? <span className="mx-note" role="note" data-testid={`before-restock-${i.variantId}`} style={{ display: "block", color: "var(--mx-danger)" }}>Runs out before a reorder could arrive</span> : null}</span>; } },
    { key: "c", header: "Days of cover", align: "end", render: (i) => (i.forecast.daysOfCover === null ? unknown(i.forecast.reason) : days(i.forecast.daysOfCover)) },
    { key: "o", header: "Runs out", align: "end", render: (i) => date(i.forecast.stockOutDate, i.forecast) },
    { key: "r", header: "Reorder by", align: "end", render: (i) => date(i.forecast.reorderDate, i.forecast) },
    { key: "q", header: "Reorder point", align: "end", render: (i) => (i.forecast.reorderPoint === null ? unknown(i.forecast.reason) : `${units(i.forecast.reorderPoint)} units`) },
    { key: "f", header: "Confidence", render: (i) => (i.forecast.confidence ? <Badge tone={CONFIDENCE[i.forecast.confidence.level].tone}>{CONFIDENCE[i.forecast.confidence.level].label}</Badge> : <span className="mx-note">None</span>) },
  ];
  const pages = data ? Math.max(1, Math.ceil(data.pagination.total / data.pagination.limit)) : 1;

  return (
    <Card
      title="Reorder and stock-out forecast"
      actions={
        <div className="mx-row">
          <form className="mx-filter-field" onSubmit={(e) => { e.preventDefault(); setQuery(search); setPage(1); }}>
            <span>Search</span><input aria-label="Search forecast" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Product, variant or SKU" />
          </form>
          <label className="mx-filter-field"><span>Sort</span>
            <select aria-label="Sort forecast" value={sort} onChange={(e) => { setSort(e.target.value as ForecastSort); setPage(1); }}>{SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          </label>
          <label className="mx-row" style={{ gap: "var(--mx-space-2)" }}><input type="checkbox" checked={all} onChange={(e) => { setAll(e.target.checked); setPage(1); }} /> Include variants with no sales</label>
        </div>
      }
      padded={false}
    >
      <div className="mx-stack" data-testid="forecast-live">
        {error ? <EmptyState title="Could not load the forecast" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <EmptyState title="Loading…" /> : (
          <>
            <p className="mx-note" style={{ margin: "var(--mx-space-3) var(--mx-space-3) 0" }}>Real data as of {formatStoreDate(data.asOf.date, timeZone, { month: "short", day: "numeric" })}, from your sales over the last {data.asOf.demandWindow.days} days with out-of-stock days left out. The run-out date counts stock available now only: Shopify does not say when incoming units arrive.</p>
            <div className="mx-row" role="group" aria-label="Filter by status" style={{ padding: "0 var(--mx-space-3)" }} data-testid="forecast-filters">
              {STATUS_FILTERS.map((f) => { const n = filterCount(data.counts, f.value); return <button key={f.value} type="button" className="mx-button mx-button-ghost" aria-pressed={status === f.value} data-active={status === f.value} onClick={() => { setStatus(f.value); setPage(1); }}>{f.label}{n !== null ? ` (${units(n)})` : ""}</button>; })}
            </div>
            {data.truncated ? <p className="mx-note" style={{ margin: "0 var(--mx-space-3)" }} data-testid="forecast-truncated">{data.truncated.hint} ({units(data.truncated.shown)} of {units(data.truncated.total)} variants.)</p> : null}
            <DataTable caption="Reorder and stock-out forecast" rows={data.items} rowKey={(i) => i.variantId} columns={cols} empty={<EmptyState title="Nothing matches" description={query || status !== "ALL" ? "Try a different search or status." : "No variant has sales or stock to forecast yet."} />} />
            {pages > 1 ? (
              <div className="mx-row mx-pager" role="navigation" aria-label="Forecast pages" data-testid="forecast-pager">
                <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <span className="mx-note">Page {data.pagination.page} of {pages} · {units(data.pagination.total)} variants</span>
                <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            ) : null}
            <p className="mx-note" style={{ margin: "0 var(--mx-space-3)" }} data-testid="forecast-stored">{data.stored ? `A daily trend is stored from ${formatStoreDate(data.stored.date, timeZone, { month: "short", day: "numeric" })}.` : "No daily trend is stored yet. It starts with the next daily run."}</p>
            <ul className="mx-plain" aria-label="About these numbers" style={{ padding: "0 var(--mx-space-3) var(--mx-space-3)" }}>{data.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul>
          </>
        )}
      </div>
      <Drawer open={openId !== null} onClose={() => setOpenId(null)} title="Forecast">
        {openId ? <ForecastPanel key={`${storeId}:${openId}`} storeId={storeId} variantId={openId} timeZone={timeZone} onOpenPlanning={() => { setOpenId(null); onOpenPlanning(); }} /> : null}
      </Drawer>
    </Card>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <div><dt>{label}</dt><dd>{children}</dd></div>;

/** Every field the variant forecast returns. */
function ForecastPanel({ storeId, variantId, timeZone, onOpenPlanning }: { storeId: string; variantId: string; timeZone: string; onOpenPlanning: () => void }) {
  const [d, setD] = useState<ForecastDetail | null>(null);
  const [error, setError] = useState<{ message: string; missing: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setD(null); setError(null);
    getForecastItem(storeId, variantId)
      .then((r) => { if (!cancelled) setD(r); })
      .catch((e: unknown) => { if (!cancelled) setError({ message: e instanceof Error ? e.message : "Could not load this variant.", missing: typeof e === "object" && e !== null && (e as { status?: number }).status === 404 }); });
    return () => { cancelled = true; };
  }, [storeId, variantId, attempt]);
  if (error) return error.missing ? <EmptyState title="This variant was not found" description="It may have been deleted in Shopify." /> : <EmptyState title="Could not load this variant" description={error.message} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!d) return <EmptyState title="Loading…" />;
  const it = d.item, f = it.forecast, badge = rowBadge(f);
  const dt = (x: string | null, why: string) => (x ? formatStoreDate(x, timeZone, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : <span className="mx-note" title={f.reason ?? undefined}>{why}</span>);
  return (
    <div className="mx-stack" data-testid="forecast-drawer">
      <section aria-label="Verdict">
        <h3 className="mx-section-title">{variantName(it)} <Badge tone={badge.tone}>{badge.label}</Badge> <Badge tone={STATE[f.state].tone}>{STATE[f.state].label}</Badge></h3>
        {f.reason ? <p className="mx-note" style={{ margin: 0 }} data-testid="forecast-reason">{f.reason}</p> : null}
        {f.stockOutBeforeRestock ? <p role="alert" data-testid="before-restock-alert" style={{ margin: 0 }}><Badge tone="danger">Runs out first</Badge> Stock is expected to run out before a reorder placed today could arrive ({days(f.planning.leadTimeDays)} lead time).</p> : null}
      </section>

      <section aria-label="Stock and rate" data-testid="forecast-numbers">
        <h3 className="mx-section-title">The numbers</h3>
        <dl className="mx-finding-meta">
          <Row label="Available now">{f.stock ? units(f.stock.available) : unknown(f.reason)}</Row>
          <Row label="Incoming">{f.stock ? units(f.stock.incoming) : unknown(f.reason)}</Row>
          <Row label="Available plus incoming">{f.stock ? units(f.stock.position) : unknown(f.reason)}</Row>
          <Row label="Sells per day">{f.unitsPerDay === null ? unknown(f.reason) : perDay(f.unitsPerDay)}</Row>
          <Row label="Ordered, last 28 days">{units(it.unitsLast28)}</Row>
          <Row label="Days of cover">{f.daysOfCover === null ? unknown(f.reason) : days(f.daysOfCover)}</Row>
          <Row label="Runs out (available stock only)">{dt(f.stockOutDate, noDateText(f))}</Row>
          <Row label="Days of cover with incoming">{f.daysOfCoverWithIncoming === null ? <span className="mx-note">No incoming units</span> : days(f.daysOfCoverWithIncoming)}</Row>
          <Row label="Runs out if incoming arrives">{f.stockOutDateWithIncoming ? dt(f.stockOutDateWithIncoming, "") : <span className="mx-note">No incoming units</span>}</Row>
          <Row label="Reorder point">{f.reorderPoint === null ? unknown(f.reason) : `${units(f.reorderPoint)} units`}</Row>
          <Row label="Days until reorder">{f.daysUntilReorder === null ? unknown(f.reason) : days(f.daysUntilReorder)}</Row>
          <Row label="Reorder by">{dt(f.reorderDate, noDateText(f))}</Row>
        </dl>
        {f.daysOfCoverWithIncoming !== null ? <p className="mx-note" style={{ margin: 0 }}>Shopify does not say when incoming units arrive, so the run-out date above counts available stock only. The incoming case is the optimistic one.</p> : null}
      </section>

      <section aria-label="Lead time" data-testid="forecast-planning">
        <h3 className="mx-section-title">Lead time and supplier used</h3>
        <dl className="mx-finding-meta">
          <Row label="Lead time">{days(f.planning.leadTimeDays)} <Badge tone="neutral">{SOURCE_BADGE[it.planningSources.leadTimeDays]}</Badge></Row>
          <Row label="Safety buffer">{days(f.planning.safetyBufferDays)} <Badge tone="neutral">{SOURCE_BADGE[it.planningSources.safetyBufferDays]}</Badge></Row>
          <Row label="Reorder cover">{days(f.planning.coverDays)}</Row>
          <Row label="Supplier">{it.supplier ?? <span className="mx-note">None set</span>} <Badge tone="neutral">{SOURCE_BADGE[it.planningSources.supplierName]}</Badge></Row>
        </dl>
        {!f.planning.merchantConfirmed ? <p className="mx-note" style={{ margin: 0 }} data-testid="forecast-starting"><Badge tone="warning">Not set by you yet</Badge> {startingValuesNote} <button type="button" className="mx-link-button" onClick={onOpenPlanning}>Open lead time settings</button></p> : null}
      </section>

      <section aria-label="Confidence" data-testid="forecast-confidence">
        <h3 className="mx-section-title">How sure is this?</h3>
        {f.confidence ? (
          <>
            <p style={{ margin: 0 }}><Badge tone={CONFIDENCE[f.confidence.level].tone}>{CONFIDENCE[f.confidence.level].label}</Badge> <span className="mx-note">A level, not a probability.</span></p>
            <ul className="mx-plain">{f.confidence.reasons.map((r) => <li key={r} className="mx-note">{r}</li>)}</ul>
          </>
        ) : <p className="mx-note" style={{ margin: 0 }}>No confidence level: there is no forecast to be confident about.</p>}
        <dl className="mx-finding-meta">
          <Row label="Weeks with enough data">{units(f.variability.weeks)}</Row>
          <Row label="Week-to-week variation">{f.variability.weeklyCv === null ? unknown("Too few weeks with sales to measure it") : f.variability.weeklyCv}</Row>
          <Row label="Sales speed basis">{f.velocityState.replace(/_/g, " ").toLowerCase()}</Row>
        </dl>
      </section>

      <section aria-label="Stored trend" data-testid="forecast-history">
        <h3 className="mx-section-title">Stored daily trend</h3>
        <p className="mx-note" style={{ margin: 0 }}>{d.history.note}</p>
        {d.history.days.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No days are stored for this variant yet.</p> : (
          <DataTable caption="Stored forecast by day" rows={d.history.days} rowKey={(x) => x.date} columns={[
            { key: "d", header: "Day", render: (x) => formatStoreDate(x.date, timeZone, { month: "short", day: "numeric" }) },
            { key: "s", header: "Status", render: (x) => (x.status ? rowBadge({ state: x.state, status: x.status }).label : STATE[x.state].label) },
            { key: "a", header: "Available", align: "end", render: (x) => (x.available === null ? unknown(null) : units(x.available)) },
            { key: "c", header: "Days of cover", align: "end", render: (x) => (x.daysOfCover === null ? unknown(null) : days(x.daysOfCover)) },
            { key: "o", header: "Runs out", align: "end", render: (x) => (x.stockOutDate ? formatStoreDate(x.stockOutDate, timeZone, { month: "short", day: "numeric" }) : "") },
            { key: "r", header: "Reorder by", align: "end", render: (x) => (x.reorderDate ? formatStoreDate(x.reorderDate, timeZone, { month: "short", day: "numeric" }) : "") },
            { key: "l", header: "Lead time used", align: "end", render: (x) => (x.leadTimeDays === null ? unknown(null) : days(x.leadTimeDays)) },
            { key: "f", header: "Confidence", render: (x) => x.confidence ?? "" },
          ]} />
        )}
      </section>

      <section aria-label="Seasonality" data-testid="forecast-seasonality">
        <h3 className="mx-section-title">Seasons that may matter</h3>
        <p className="mx-note" style={{ margin: 0 }}>{d.seasonality.label}. There is no seasonal model: the forecast does not anticipate these.</p>
        {d.seasonality.items.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>None in your Business Brain calendar.</p> : (
          <ul className="mx-plain">{d.seasonality.items.map((s) => <li key={s.id}><strong>{s.name}</strong> <Badge tone={s.timing === "ACTIVE" ? "info" : "neutral"}>{TIMING_LABEL[s.timing]}</Badge> <span className="mx-note">{formatStoreDate(s.startDate, timeZone, { month: "short", day: "numeric" })} to {formatStoreDate(s.endDate, timeZone, { month: "short", day: "numeric" })}{s.expectedEffect ? ` · ${s.expectedEffect}` : ""}</span></li>)}</ul>
        )}
      </section>
      <ul className="mx-plain" aria-label="About these numbers">{d.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul>
    </div>
  );
}
