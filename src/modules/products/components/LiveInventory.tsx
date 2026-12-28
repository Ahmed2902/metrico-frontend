"use client";

import { lockedReason } from "@/modules/team/roles";
import { VariantCell } from "./VariantCell";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Badge, Button, Card, DataTable, Drawer, EmptyState, KpiTile, ProductImage, type Column, LoadingState } from "@/shared/design-system";
import { LiveDemand } from "./LiveDemand";
import { StoreLeadTimes } from "./LeadTimes";
import { LiveForecast } from "./LiveForecast";
import { LiveValuation } from "./LiveValuation";
import { MoneyGate } from "@/shared/components/MoneyGate";
import { canEditBrain } from "@/modules/settings/business-brain.api";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getInventory, getInventoryItem, setLocationCounts, type InventoryDetail, type InventoryItem, type InventoryList, type InventorySort, type StockDay, type StockLocation, type StockState } from "../inventory.api";
import { SOURCE_LABEL, STATE_LABEL, choiceToSetting, choiceValue, excludedText, historyValues, knownDays, oversoldText, stockOutDays, units, variantName } from "../inventory.model";

const PAGE_SIZE = 25;
const SORTS: { value: InventorySort; label: string }[] = [{ value: "title", label: "Product name" }, { value: "available_asc", label: "Lowest available first" }, { value: "available_desc", label: "Highest available first" }, { value: "onHand_desc", label: "Most on hand first" }];
const unknown = (why: string | null) => <span className="mx-unknown" data-value-state="unknown" title={why ?? undefined}>Unknown</span>;

/* Real stock from Shopify, per variant, over the locations that count toward what you can sell. Stock that is not tracked, or that
   sits only at locations that do not count, is Unknown with its reason. A real 0 is 0. Overselling is shown as a warning. */
export function LiveInventory({ storeId, role, timeZone, middle, after }: { storeId: string; role?: string | null; timeZone: string; /** Shown between the stock summary cards and the rest of the stock detail. */ middle?: React.ReactNode; /** Shown last. */ after?: React.ReactNode }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [state, setState] = useState<StockState | "">("");
  const [sort, setSort] = useState<InventorySort>("title");
  const [data, setData] = useState<InventoryList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Raised when the store's days change: the forecast is worked out from them.
  const [planned, setPlanned] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const reload = useCallback(() => setAttempt((a) => a + 1), []);
  const initialForecast = useSearchParams().get("forecast");
  const loaded = data !== null;
  // A finding can link straight to a section (#stock-value, #planning-settings): scroll there once the tab has loaded.
  useEffect(() => {
    if (!loaded || typeof window === "undefined" || !window.location.hash) return;
    const id = window.location.hash.slice(1);
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "start" }), 300);
    return () => window.clearTimeout(t);
  }, [loaded]);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    getInventory(storeId, { page, limit: PAGE_SIZE, search: query, state, sort })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) { setData(null); setError(e instanceof Error ? e.message : "Could not load inventory."); } });
    return () => { cancelled = true; };
  }, [storeId, page, query, state, sort, attempt]);

  // The table and the ads below stay on the page even while stock loads or fails to load.
  if (error) return <div className="mx-stack"><EmptyState title="Could not load inventory" description={error} action={<Button onClick={reload}>Try again</Button>} />{middle}{after}</div>;
  if (!data) return <div className="mx-stack"><LoadingState />{middle}{after}</div>;
  const canEdit = canEditBrain(role);
  const s = data.summary, k = s.known;
  const pages = Math.max(1, Math.ceil(data.pagination.total / data.pagination.limit));
  const cols: Column<InventoryItem>[] = [
    { key: "p", header: "Product", render: (i) => <VariantCell row={i} onOpen={() => setOpenId(i.variantId)} testId={`variant-${i.variantId}`} /> },
    { key: "a", header: "Available", align: "end", render: (i) => (i.stock.counted ? <span data-oversold={i.stock.oversold}>{units(i.stock.counted.available)}{i.stock.oversold ? <> <Badge tone="danger">Oversold</Badge></> : null}</span> : unknown(i.stock.reason)) },
    { key: "o", header: "On hand", align: "end", render: (i) => (i.stock.counted ? units(i.stock.counted.onHand) : unknown(i.stock.reason)) },
    { key: "c", header: "Committed", align: "end", render: (i) => (i.stock.counted ? units(i.stock.counted.committed) : unknown(i.stock.reason)) },
    { key: "n", header: "Incoming", align: "end", render: (i) => (i.stock.counted ? units(i.stock.counted.incoming) : unknown(i.stock.reason)) },
    { key: "s", header: "Status", render: (i) => <span><Badge tone={STATE_LABEL[i.stock.state].tone}>{STATE_LABEL[i.stock.state].text}</Badge>{excludedText(i.stock) ? <span className="mx-note" style={{ display: "block" }}>{excludedText(i.stock)}</span> : null}</span> },
  ];
  return (
    <div className="mx-stack" data-testid="inventory-live">
      <p className="mx-note" style={{ margin: 0 }}>Only the locations that count toward what you can sell are added up. Stock Shopify does not track is Unknown, not 0.</p>
      {s.locationsNeedingReview > 0 ? (
        <div className="mx-card-note" role="status" data-testid="locations-review" style={{ padding: "var(--mx-space-3)", border: "1px solid var(--mx-warning)", borderRadius: "var(--mx-radius)" }}>
          <strong>Choose which locations count.</strong> {s.locationsNeedingReview === 1 ? "One location is" : `${s.locationsNeedingReview} locations are`} not counted yet because Shopify does not say whether {s.locationsNeedingReview === 1 ? "it fulfils" : "they fulfil"} online orders. Metrico does not guess.
        </div>
      ) : null}
      <section id="products-inventory" aria-label="Stock summary" className="mx-kpis4" data-testid="inventory-summary">
        <KpiTile label="Variants" state={{ kind: "number", value: s.variants }} hint={`${s.byState.KNOWN} counted · ${s.byState.UNTRACKED} not tracked · ${s.byState.NO_COUNTED_LOCATION} no counted location`} />
        <KpiTile label="Available" state={{ kind: "number", value: k.available }} hint={`Across ${k.variants} counted variants`} />
        <KpiTile label="On hand" state={{ kind: "number", value: k.onHand }} />
        <KpiTile label="Committed" state={{ kind: "number", value: k.committed }} />
        <KpiTile label="Incoming" state={{ kind: "number", value: k.incoming }} />
        <KpiTile label="Oversold variants" state={{ kind: "number", value: k.oversoldVariants }} hint={k.oversoldVariants > 0 ? "More sold than Shopify has" : undefined} />
      </section>
      {middle}
      {middle ? <h2 className="mx-section-title" id="products-stock" style={{ margin: 0 }}>Stock detail</h2> : null}
      <StoreLeadTimes storeId={storeId} role={role} onSaved={() => setPlanned((n) => n + 1)} />
      <LiveForecast key={`forecast-${planned}`} storeId={storeId} timeZone={timeZone} initialVariantId={initialForecast} />
      <div id="stock-value"><MoneyGate title="Stock value" what="What the stock on hand is worth, at cost, by product and variant."><LiveValuation storeId={storeId} /></MoneyGate></div>
      <LocationsCard storeId={storeId} locations={data.locations} canEdit={canEdit} onChanged={reload} />
      <Card
        title="Stock by variant"
        actions={
          <div className="mx-row">
            <form className="mx-filter-field" onSubmit={(e) => { e.preventDefault(); setQuery(search); setPage(1); }}>
              <span>Search</span><input aria-label="Search inventory" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Product, variant or SKU" />
            </form>
            <label className="mx-filter-field"><span>Status</span>
              <select aria-label="Stock status" value={state} onChange={(e) => { setState(e.target.value as StockState | ""); setPage(1); }}>
                <option value="">All</option><option value="KNOWN">Counted</option><option value="UNTRACKED">Not tracked</option><option value="NO_COUNTED_LOCATION">No counted location</option>
              </select>
            </label>
            <label className="mx-filter-field"><span>Sort</span>
              <select aria-label="Sort stock" value={sort} onChange={(e) => { setSort(e.target.value as InventorySort); setPage(1); }}>{SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
            </label>
          </div>
        }
        padded={false}
      >
        <DataTable caption="Stock by variant" rows={data.items} rowKey={(i) => i.variantId} columns={cols} empty={<EmptyState title="No variants found" description={query || state ? "Try a different search or status." : "No products have synced from Shopify yet."} />} />
        {pages > 1 ? (
          <div className="mx-row mx-pager" role="navigation" aria-label="Inventory pages" data-testid="inventory-pager">
            <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span className="mx-note">Page {data.pagination.page} of {pages} · {units(data.pagination.total)} variants</span>
            <Button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        ) : null}
      </Card>
      <LiveDemand storeId={storeId} timeZone={timeZone} />
      <ul className="mx-plain" aria-label="About these numbers">{data.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul>
      <Drawer open={openId !== null} onClose={() => setOpenId(null)} title="Stock">
        {openId ? <VariantPanel key={`${storeId}:${openId}`} storeId={storeId} variantId={openId} timeZone={timeZone} /> : null}
      </Drawer>
      {after}
    </div>
  );
}

function LocationsCard({ storeId, locations, canEdit, onChanged }: { storeId: string; locations: StockLocation[]; canEdit: boolean; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const change = async (l: StockLocation, value: string) => {
    setBusy(l.id); setNotice(null);
    try {
      await setLocationCounts(storeId, l.id, choiceToSetting(value));
      setNotice({ tone: "success", text: `Saved. ${l.name} ${value === "yes" ? "now counts" : value === "no" ? "no longer counts" : "now follows Shopify"}.` });
      onChanged();
    } catch (e) {
      const err = e as { status?: number; message?: string };
      if (err.status === 403) setForbidden(true);
      setNotice({ tone: "danger", text: err.status === 403 ? "Only owners and admins can change which locations count." : (err.message ?? "Could not save this choice.") });
    } finally { setBusy(null); }
  };
  const readOnly = !canEdit || forbidden;
  return (
    <Card title="Which locations count">
      <div className="mx-stack" data-testid="inventory-locations">
        <p className="mx-note" style={{ margin: 0 }}>Shopify can hold stock at several places. Only the locations that fulfil online orders should count toward what you can sell. Stock at the others is shown as &ldquo;not counted&rdquo; and never added in.</p>
        {locations.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No locations have synced from Shopify yet.</p> : (
          <ul className="mx-evidence">
            {locations.map((l) => (
              <li key={l.id} data-testid={`location-${l.id}`} data-review={l.needsReview}>
                <span className="mx-evidence-label"><strong>{l.name}</strong> <Badge tone={l.counts ? "success" : l.needsReview ? "warning" : "neutral"}>{l.counts ? "Counted" : "Not counted"}</Badge> <span className="mx-note">{SOURCE_LABEL[l.source]}</span></span>
                <span className="mx-note">{l.reason}</span>
                {l.source !== "INACTIVE" ? (
                  <label className="mx-filter-field"><span>Count this location</span>
                    <select aria-label={`Count ${l.name}`} value={choiceValue(l)} disabled={readOnly || busy === l.id} onChange={(e) => void change(l, e.target.value)}>
                      <option value="auto">Follow Shopify</option><option value="yes">Count it</option><option value="no">Do not count it</option>
                    </select>
                  </label>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {readOnly ? <p className="mx-note" style={{ margin: 0 }} data-testid="locations-readonly">{lockedReason()}</p> : null}
        {notice ? <p role="status" data-tone={notice.tone} className="mx-note" style={{ margin: 0 }} data-testid="locations-notice">{notice.text}</p> : null}
      </div>
    </Card>
  );
}

/** One column per day. A day before the first observation is a dotted slot (Unknown), never a zero bar; negative available is drawn below the line in the danger colour. */
function History({ days, timeZone }: { days: StockDay[]; timeZone: string }) {
  const values = historyValues(days, "available");
  const known = values.filter((v): v is number => v !== null);
  const max = Math.max(1, ...known.map(Math.abs));
  const label = (d: StockDay, v: number | null) => `${formatStoreDate(d.date, timeZone, { weekday: "short", month: "short", day: "numeric" })}: ${v === null ? "Unknown (before the first observation)" : `${units(v)} available`}`;
  return (
    <div className="mx-stack" style={{ gap: "var(--mx-space-1)" }}>
      <div role="img" aria-label={`Available units at the end of each day. ${days.length - knownDays(days)} days are Unknown, ${stockOutDays(days)} days had no stock.`} data-testid="stock-history" style={{ display: "flex", alignItems: "flex-end", gap: 2, blockSize: 120 }}>
        {days.map((d, i) => {
          const v = values[i]!;
          return v === null
            ? <span key={d.date} title={label(d, v)} data-gap="unknown" style={{ flex: 1, minInlineSize: 2, blockSize: 14, border: "1px dashed var(--mx-border-strong)", borderRadius: 2 }} />
            : <span key={d.date} title={label(d, v)} data-has-data="true" data-out={v <= 0} style={{ flex: 1, minInlineSize: 2, blockSize: `${Math.max(3, (Math.abs(v) / max) * 100)}%`, background: v < 0 ? "var(--mx-danger)" : v === 0 ? "var(--mx-warning)" : "var(--mx-chart-1)", borderRadius: 2 }} />;
        })}
      </div>
      <p className="mx-note" style={{ margin: 0 }}>Dotted slot = Unknown (no observation yet), not zero. Amber = 0 available. Red = oversold.</p>
    </div>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <div><dt>{label}</dt><dd>{children}</dd></div>;

/** Every field the variant endpoint returns, in sections. */
function VariantPanel({ storeId, variantId, timeZone }: { storeId: string; variantId: string; timeZone: string }) {
  const [d, setD] = useState<InventoryDetail | null>(null);
  const [error, setError] = useState<{ message: string; missing: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setD(null); setError(null);
    getInventoryItem(storeId, variantId, 30)
      .then((r) => { if (!cancelled) setD(r); })
      .catch((e: unknown) => { if (!cancelled) setError({ message: e instanceof Error ? e.message : "Could not load this variant.", missing: typeof e === "object" && e !== null && (e as { status?: number }).status === 404 }); });
    return () => { cancelled = true; };
  }, [storeId, variantId, attempt]);
  if (error) return error.missing ? <EmptyState title="This variant was not found" description="It may have been deleted in Shopify." /> : <EmptyState title="Could not load this variant" description={error.message} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!d) return <LoadingState />;
  const st = d.stock, over = oversoldText(st), excl = excludedText(st), c = st.counted;
  return (
    <div className="mx-stack" data-testid="variant-drawer">
      <section aria-label="Variant">
        <div className="mx-row" style={{ flexWrap: "nowrap", alignItems: "center" }}><ProductImage title={d.product.title} src={d.product.imageUrl ?? null} size="lg" /><h3 className="mx-section-title" style={{ margin: 0 }}>{variantName(d)}</h3></div>
        <dl className="mx-finding-meta">
          <Row label="Product">{d.product.title}</Row>
          <Row label="Product status">{d.product.status.toLowerCase()}</Row>
          <Row label="Variant">{d.variant.displayName ?? d.variant.title ?? <span className="mx-note">Not recorded</span>}</Row>
          <Row label="SKU">{d.variant.sku ?? <span className="mx-note">Not recorded</span>}</Row>
          <Row label="Tracked by Shopify">{d.tracked ? "Yes" : "No"}</Row>
        </dl>
      </section>

      <section aria-label="Stock now" data-testid="variant-stock">
        <h3 className="mx-section-title">Stock now <Badge tone={STATE_LABEL[st.state].tone}>{STATE_LABEL[st.state].text}</Badge></h3>
        {st.state !== "KNOWN" ? <p className="mx-note" style={{ margin: 0 }} data-testid="stock-reason">Unknown: {st.reason}</p> : null}
        {over ? <p role="alert" data-testid="oversold-warning" style={{ margin: 0 }}><Badge tone="danger">Oversold</Badge> {over}</p> : null}
        <dl className="mx-finding-meta">
          <Row label="Available">{c ? units(c.available) : unknown(st.reason)}</Row>
          <Row label="On hand">{c ? units(c.onHand) : unknown(st.reason)}</Row>
          <Row label="Committed">{c ? units(c.committed) : unknown(st.reason)}</Row>
          <Row label="Incoming">{c ? units(c.incoming) : unknown(st.reason)}</Row>
          <Row label="Counted locations">{units(st.locationsCounted)}</Row>
          <Row label="Last updated">{st.lastUpdatedAt ? formatStoreDate(st.lastUpdatedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : <span className="mx-note">Not recorded</span>}</Row>
        </dl>
        {st.excluded ? (
          <div data-testid="stock-excluded">
            <p className="mx-note" style={{ margin: 0 }}>{excl}</p>
            <dl className="mx-finding-meta">
              <Row label="Not counted: on hand">{units(st.excluded.onHand)}</Row>
              <Row label="Not counted: available">{units(st.excluded.available)}</Row>
              <Row label="Not counted: committed">{units(st.excluded.committed)}</Row>
              <Row label="Not counted: incoming">{units(st.excluded.incoming)}</Row>
            </dl>
          </div>
        ) : null}
      </section>

      <section aria-label="By location" data-testid="variant-locations">
        <h3 className="mx-section-title">By location</h3>
        {d.byLocation.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>{d.tracked ? "No stock level has synced at any location." : "Shopify does not track this variant, so there is nothing to break down."}</p> : (
          <DataTable caption="Stock by location" rows={d.byLocation} rowKey={(l) => l.locationId} columns={[
            { key: "n", header: "Location", render: (l) => l.name },
            { key: "c", header: "Counted", render: (l) => <Badge tone={l.counted ? "success" : "neutral"}>{l.counted ? "Counted" : "Not counted"}</Badge> },
            { key: "a", header: "Available", align: "end", render: (l) => units(l.available) },
            { key: "o", header: "On hand", align: "end", render: (l) => units(l.onHand) },
            { key: "m", header: "Committed", align: "end", render: (l) => units(l.committed) },
            { key: "i", header: "Incoming", align: "end", render: (l) => units(l.incoming) },
          ]} />
        )}
      </section>

      <section aria-label="History" data-testid="variant-history">
        <h3 className="mx-section-title">Last {d.range.days} days</h3>
        <p className="mx-note" style={{ margin: 0 }}>{d.history.note}</p>
        {d.history.state === "AVAILABLE" && d.history.days.length ? (
          <>
            <History days={d.history.days} timeZone={timeZone} />
            <p className="mx-note" style={{ margin: 0 }} data-testid="history-summary">{knownDays(d.history.days)} of {d.history.days.length} days have a stock figure. {stockOutDays(d.history.days)} of them had nothing available.</p>
            <details>
              <summary>Every day</summary>
              <DataTable caption="Stock by day" rows={d.history.days} rowKey={(x) => x.date} columns={[
                { key: "d", header: "Day", render: (x) => formatStoreDate(x.date, timeZone, { month: "short", day: "numeric" }) },
                { key: "a", header: "Available", align: "end", render: (x) => (x.available === null ? unknown("Before the first observation") : units(x.available)) },
                { key: "o", header: "On hand", align: "end", render: (x) => (x.onHand === null ? unknown("Before the first observation") : units(x.onHand)) },
                { key: "m", header: "Committed", align: "end", render: (x) => (x.committed === null ? unknown("Before the first observation") : units(x.committed)) },
                { key: "i", header: "Incoming", align: "end", render: (x) => (x.incoming === null ? unknown("Before the first observation") : units(x.incoming)) },
                { key: "l", header: "Locations observed", align: "end", render: (x) => units(x.locationsObserved) },
              ]} />
            </details>
          </>
        ) : null}
      </section>

      <section aria-label="Locations" data-testid="variant-location-rules">
        <h3 className="mx-section-title">Which locations count</h3>
        <ul className="mx-plain">{d.locations.map((l) => <li key={l.id} className="mx-note"><strong>{l.name}:</strong> {l.counts ? "counted" : "not counted"} · {SOURCE_LABEL[l.source]}. {l.reason}</li>)}</ul>
      </section>
      <ul className="mx-plain" aria-label="About these numbers">{d.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul>
    </div>
  );
}
