"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Badge, Button, Card, EmptyState, LoadingState, ProductImage } from "@/shared/design-system";
import { ChangeChip, CompareBars, FilterChips } from "@/shared/design-system/kit";
import { useDemoScenario } from "@/modules/demo-data/scenario";
import { useSession } from "@/modules/session/SessionProvider";
import { can } from "@/modules/team/roles";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { useProductImage } from "../ProductMediaProvider";
import { getPriceChanges, type PriceChange, type PriceChanges as Data } from "../price-changes.api";
import { PRICE_PERIODS, VERDICT, amount, compareRows, pageBack, profitBars, profitChip, signedAmount, signedPercent, totalLabel } from "../price-changes.model";
import "./price-changes.css";

const LIMIT = 5;
const COSTS_HREF = "/app/settings?tab=costs";
/** What happened to sales and profit after each price change, for the whole store or for one product. */
export function PriceChanges({ storeId, productId, demo = false, onOpen }: { storeId: string; productId?: string; demo?: boolean; /** Opens the product; left out where the product is already open. */ onOpen?: (productId: string) => void }) {
  const allowed = useCanViewMoney();
  const { timeZone } = useSharedFilters();
  const [scenario] = useDemoScenario(storeId);
  const [days, setDays] = useState(90);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ key: string; data: Data | null; error: string | null; none?: boolean } | null>(null);
  const root = useRef<HTMLElement>(null);
  const key = [storeId, productId, demo && scenario, days, page, attempt].join("|");
  useEffect(() => {
    if (!allowed) return;
    let off = false;
    getPriceChanges(storeId, { days, page, limit: LIMIT, productId }, demo).then((data) => {
      if (off) return;
      const back = pageBack(data, page);
      if (back) setPage(back); else setState({ key, data, error: null });
    }, (e: { status?: number; message?: string }) => {
      // A server that does not have the read yet answers 404: nothing is drawn. A demo failure is worded here, because the client words it for developers.
      if (!off) setState({ key, data: null, error: demo ? "The demo data could not be read. Try again in a moment." : e?.message || "Try again in a moment.", none: e?.status === 404 });
    });
    return () => { off = true; };
  }, [key, allowed]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!allowed || state?.none) return null;
  const { data, error } = state?.key === key ? state : { data: null, error: null };
  const pages = data ? Math.max(1, Math.ceil(data.pagination.total / data.pagination.limit)) : 1;
  // The button that was pressed goes away while the next answer loads, so focus moves to the section and is not lost.
  const move = (to: () => void) => { to(); root.current?.focus(); };
  const day = (d: string) => formatStoreDate(d, timeZone);
  const nothing = `No price changes in the last ${days} days`;

  return (
    <section ref={root} id={productId ? undefined : "products-price-changes"} aria-label="Price changes" tabIndex={-1} className="mx-price-changes" data-testid="price-changes">
      <Card title="Price changes" money>
        <div className="mx-price-body">
          <FilterChips ariaLabel="Period" value={String(days)} onChange={(id) => { setDays(Number(id)); setPage(1); }} chips={PRICE_PERIODS.map((d) => ({ id: String(d), label: `${d} days`, count: null }))} />
          {error ? <div role="alert"><EmptyState title="Could not load the price changes" description={error} action={<Button onClick={() => move(() => setAttempt(attempt + 1))}>Try again</Button>} /></div>
            : !data ? <LoadingState />
            : data.items.length === 0 ? (productId ? <p className="mx-note" data-testid="price-changes-none">{nothing}.</p> : <EmptyState title={nothing} description="From now on, when you change a price in Shopify, its sales and profit before and after show here." />)
            : (
              <>
                <p className="mx-note">What happened after each price change. Other things can move sales too, so read what else changed.</p>
                <p className="mx-note" data-testid="price-profit-means">Profit here is sales after discounts and refunds, minus the product cost. Ads, shipping and fees are not taken off.</p>
                <ul className="mx-plain mx-price-list">{data.items.map((c) => <Entry key={c.id} c={c} currency={data.currency} day={day} onOpen={onOpen} />)}</ul>
              </>
            )}
          {data && pages > 1 ? (
            <div className="mx-row mx-pager" role="navigation" aria-label="Price change pages">
              <Button disabled={page <= 1} onClick={() => move(() => setPage(page - 1))}>Previous</Button>
              <span className="mx-note">Page {data.pagination.page} of {pages} · {data.pagination.total.toLocaleString("en-US")} price changes</span>
              <Button disabled={page >= pages} onClick={() => move(() => setPage(page + 1))}>Next</Button>
            </div>
          ) : null}
          {data?.courier?.note ? <p className="mx-note" data-testid="price-courier">{data.courier.note}</p> : null}
          {data?.recordingSince ? <p className="mx-note" data-testid="price-recording-since">Price changes are recorded since {day(data.recordingSince)}.</p> : null}
        </div>
      </Card>
    </section>
  );
}

function Entry({ c, currency, day, onOpen }: { c: PriceChange; currency: string; day: (d: string) => string; onOpen?: (id: string) => void }) {
  const { store } = useSession();
  const image = useProductImage(c.productId);
  // The date of the change carries the year.
  const short = (d: string) => formatStoreDate(d, "UTC", { month: "short", day: "numeric" }).replace(" ", "\u00a0");
  const verdict = VERDICT[c.verdict];
  const bars = profitBars(c), chip = profitChip(c);
  // Too early is not a gap in the data: a dash, and the message says when there will be a result.
  const unknown = c.verdict === "TOO_EARLY" || c.windowDays === 0 ? <><span aria-hidden="true">—</span><span className="mx-visually-hidden">Not known yet</span></> : <span className="mx-unknown" data-value-state="unknown" title={c.message}>Unknown</span>;
  const signed = (n: number | null) => (n === null ? unknown : signedAmount(n, currency));
  return (
    <li data-verdict={c.verdict} data-testid="price-change">
      <div className="mx-price-head">
        <ProductImage productId={c.productId} title={c.productTitle} src={image} size="md" />
        <div>
          <h3>{onOpen ? <button type="button" className="mx-link-button" onClick={() => onOpen(c.productId)}>{c.productTitle}</button> : c.productTitle}</h3>
          <span className="mx-note">{c.variantTitle ? `${c.variantTitle} · ` : ""}{day(c.changedOn)}{c.source === "ORDERS" ? " · Found from past orders" : ""}</span>
        </div>
        {verdict ? <Badge tone={verdict.tone}>{verdict.text}</Badge> : null}
      </div>
      <p className="mx-price-move"><span className="mx-visually-hidden">Price from </span>{amount(c.oldPrice, currency)} <span aria-hidden="true">→</span><span className="mx-visually-hidden"> to </span> <strong>{amount(c.newPrice, currency)}</strong> <span className="mx-note">{signedPercent(c.changePercent)}</span></p>
      <p>{c.message}{c.verdict === "COST_UNKNOWN" ? <> {can(store?.role, "editCosts") ? <Link className="mx-card-link" href={COSTS_HREF}>Check the cost</Link> : <span className="mx-note">An owner or admin can check the cost.</span>}</> : null}</p>
      <div className="mx-price-compare">
        <div>
          <table className="mx-table">
            <caption className="mx-visually-hidden">{c.productTitle}, before and after the price change</caption>
            <thead><tr><td />{([["Before", c.before], ["After", c.after]] as const).map(([name, s]) => <th key={name} scope="col" data-align="end">{name}{s && c.windowDays > 0 ? <span>{short(s.from)} to {short(s.to)}</span> : null}</th>)}</tr></thead>
            <tbody>{compareRows(c, currency).map((r) => <tr key={r.key} data-row={r.key}><th scope="row">{r.label}</th><td data-align="end">{r.before ?? unknown}</td><td data-align="end">{r.after ?? unknown}</td></tr>)}</tbody>
          </table>
          {c.windowDays > 0 ? <p className="mx-note">Both sides have the same number of days: {c.windowDays}. For units and profit a day, a day counts only when it was in stock.</p> : null}
        </div>
        <div className="mx-price-side">
          {bars ? <div className="mx-price-bars"><h4>Profit a day</h4><CompareBars ariaLabel="Profit a day, before and after" rows={bars} format={(n) => amount(n, currency)} /></div> : null}
          <div>
            <h4>After compared with before</h4>
            <dl className="mx-price-diff">
              <div><dt>Units a day</dt><dd>{c.change.unitsPerDayPercent === null ? unknown : signedPercent(c.change.unitsPerDayPercent)}</dd></div>
              <div><dt>Profit a day</dt><dd>{chip ? <ChangeChip metric={chip} format={(n) => amount(n, currency)} /> : signed(c.change.profitPerDay)}</dd></div>
              {c.after && c.windowDays > 0 ? <div><dt>{totalLabel(c.after.inStockDays)}</dt><dd>{signed(c.change.profitTotal)}</dd></div> : null}
            </dl>
          </div>
        </div>
      </div>
      <div className="mx-price-also" data-testid="price-also">
        <h4>What else changed in that time</h4>
        {c.alsoChanged.length ? <ul>{c.alsoChanged.map((a, i) => <li key={`${a.key}-${i}`}>{a.text}</li>)}</ul> : <p className="mx-note">Metrico found nothing else that changed.</p>}
      </div>
    </li>
  );
}
