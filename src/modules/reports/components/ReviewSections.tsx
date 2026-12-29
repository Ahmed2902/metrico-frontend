"use client";

import Link from "next/link";
import { Badge, UnknownValue } from "@/shared/design-system";
import { dayText, itemText } from "@/modules/business-performance/ad-freshness.model";
import { MoneyGate } from "@/shared/components/MoneyGate";
import { displayCurrency, egp } from "@/shared/lib/display-currency";
import { guardMoney, moneyAllowed } from "@/shared/lib/money-access";
import "./review-sections.css";

/* The daily brief, weekly review and monthly review (backend review section): one page of sections, each either its data or {unavailable: reason}. Nothing is recalculated here.
   A missing number is Unknown; a change is green when it moves the good way and red when it moves the bad way. */
type Unavailable = { unavailable: string | null };
type Metric = { key: string; label: string; value: number | null; previous: number | null; changePct: number | null; goodWhen: "UP" | "DOWN" | "NONE"; state: string; unit: "MONEY" | "COUNT" | "RATIO" };
type Product = { title: string | null; unitsSold: number | null; netRevenue: number | null; marginPct: number | null; changePct: number | null };
type Watch = { title: string | null; issue: "OUT_OF_STOCK" | "LOW_STOCK" | "HIGH_RETURNS" | "STALLED" | "LOSING_MONEY"; detail: string };
type Goals = { targetRoas: number | null; roas: number | null; roasMet: boolean | null; monthlyRevenueTarget: number | null; revenueShareOfMonthlyTargetPct: number | null; revenueTargetNote: string | null };
type Decisions = { recorded: { title: string; kind: "DECISION" | "OUTCOME"; on: string | null }[]; followUpsDue: { title: string; decidedOn: string | null; followUpOn: string }[] };
type DeliveryPart = { state: string; reason?: string | null; /** One plain line (backend). */ summary?: string | null; [k: string]: unknown };
/** What the store kept, from the backend's own profit and loss. Costs are positive numbers; the labels say "Less ...". */
export type ReviewLine = { key: string; label: string; value: number | null; previous: number | null; changePct: number | null; goodWhen: "UP" | "DOWN" };
export type ReviewProfit = { comparedWith: { from: string; to: string }; lines: ReviewLine[]; netProfit: ReviewLine; marginPct: number | null; notes: string[] };
export type ReviewAction = { findingId: string; title: string; subject: string | null; action: string; why: string; atStake: { amount: number; currency: string; days: number | null } | null };
/** What the changes are against. `complete` is false when Metrico does not have all of those days: then nothing is compared, and the first line of `why` says so. */
export type ReviewComparison = { from: string; to: string; complete: boolean; note: string | null };
export type ReviewContent = { /** Missing on reports saved before it existed. */ comparison?: ReviewComparison; /** The currency of every amount. Absent on a server that does not send it. */ currency?: string | null; /** Both are missing on reports saved before they existed. */ profit?: ReviewProfit | Unavailable; actions?: ReviewAction[] | Unavailable; /** Plain lines on what moved the numbers (backend). */ why?: string[]; headline?: Metric[] | Unavailable; topProducts?: Product[] | Unavailable; watchlist?: Watch[] | Unavailable; goals?: Goals | Unavailable; decisions?: Decisions | Unavailable; delivery?: DeliveryPart };

export const hasReview = (content: unknown): content is { review: ReviewContent } => !!content && typeof content === "object" && typeof (content as { review?: unknown }).review === "object" && (content as { review?: unknown }).review !== null;

const isUnavailable = (x: unknown): x is Unavailable => !!x && typeof x === "object" && !Array.isArray(x) && "unavailable" in (x as object);
const unknown = (why?: string | null) => <UnknownValue title={why ?? undefined} />;
const NOT_WORKED_OUT = "This part could not be worked out.";
const ISSUE_TEXT: Record<Watch["issue"], { text: string; tone: "danger" | "warning" | "neutral" }> = {
  OUT_OF_STOCK: { text: "Out of stock", tone: "danger" }, LOW_STOCK: { text: "Low stock", tone: "warning" }, HIGH_RETURNS: { text: "High returns", tone: "warning" },
  STALLED: { text: "Stalled", tone: "neutral" }, LOSING_MONEY: { text: "Losing money", tone: "danger" },
};

type Money = (n: number) => string;
const plain = guardMoney((n: number) => Math.round(n).toLocaleString("en-US"));
/** How the review's amounts are written. In the app that is the store's currency. A public page has no store to ask, so only a currency the report itself carries is written: without one
    the number stands alone and the page says so. It is never guessed. */
function moneyOf(review: ReviewContent, inApp: boolean): { money: Money; code: string | null } {
  if (inApp) return { money: egp, code: displayCurrency() };
  const code = review.currency ?? (Array.isArray(review.actions) ? review.actions.find((a) => a.atStake)?.atStake?.currency : null) ?? null;
  return { money: code ? (n) => (moneyAllowed() ? `${code} ${plain(n)}` : plain(n)) : plain, code };
}
const amount = (n: number, unit: Metric["unit"], egp: Money) => (unit === "MONEY" ? egp(n) : unit === "RATIO" ? `${n.toFixed(2)}x` : Math.round(n).toLocaleString("en-US"));
/** Green when the change is the good way, red when it is the bad way, neutral when it is not good or bad (or the direction is not known). */
export function changeTone(goodWhen: Metric["goodWhen"], changePct: number | null): "good" | "bad" | "flat" {
  if (changePct === null || changePct === 0 || goodWhen === "NONE") return "flat";
  return (changePct > 0) === (goodWhen === "UP") ? "good" : "bad";
}
const pctText = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;

function Missing({ why, name }: { why: string | null; name: string }) {
  return <p style={{ margin: 0 }} data-testid={`review-unavailable-${name}`}><Badge tone="warning">Not included</Badge> {why ?? NOT_WORKED_OUT}</p>;
}

/** "Nov 21 to Nov 27", and "Dec 29, 2025 to Jan 4" when the years differ. */
const datesText = (c: { from: string; to: string }) => (c.from === c.to ? dayText(c.from, c.to) : `${dayText(c.from, c.to)} to ${dayText(c.to, c.to)}`);

const Change = ({ line, quiet }: { line: ReviewLine; /** Nothing is compared in the whole report, which is said once. */ quiet: boolean }) => {
  const tone = changeTone(line.goodWhen, line.changePct);
  return quiet ? <span /> : line.changePct === null ? <span className="mx-note">No comparison</span> : <span className="mx-note" data-tone={tone} style={{ color: tone === "good" ? "var(--mx-success)" : tone === "bad" ? "var(--mx-danger)" : undefined }}>{pctText(line.changePct)}</span>;
};

/** What to do next: at most three, each with why and a way to it. No link on a public page. */
function Actions({ actions, links }: { actions: ReviewAction[] | Unavailable; links: boolean }) {
  return (
    <section aria-label="What to do next" data-testid="review-actions">
      <h3 className="mx-section-title">What to do next</h3>
      {isUnavailable(actions) ? <Missing name="actions" why={actions.unavailable} /> : actions.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>Nothing needs you right now.</p> : (
        <ol className="mx-review-actions">
          {actions.map((a) => (
            <li key={a.findingId}>
              <div><strong>{a.subject && !a.title.includes(a.subject) ? `${a.subject}: ${a.title}` : a.title}</strong><p>{a.action}</p><p className="mx-note">{a.why}</p></div>
              <div className="mx-review-action-end">
                {a.atStake ? <MoneyGate title="At stake" what="What this could cost."><span>{a.atStake.currency} {Math.round(a.atStake.amount).toLocaleString("en-US")} <span className="mx-note">at stake{a.atStake.days ? ` over ${a.atStake.days} days` : ""}</span></span></MoneyGate> : null}
                {links ? <Link className="mx-button mx-button-secondary" href={`/app/advisor?finding=${encodeURIComponent(a.findingId)}`} aria-label={`Open: ${a.title}`}>Open</Link> : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** The same figures as `content.money` of the money summary and the weekly business review. */
export type ReportMoney = Pick<ReviewProfit, "lines" | "netProfit" | "marginPct" | "notes"> & { currency: string; comparison: ReviewComparison };
export function MoneyKept({ data }: { data: ReportMoney }) {
  const { comparison: c } = data, quiet = !c.complete;
  return (
    <div className="mx-stack" data-testid="report-money">
      {quiet && c.note ? <p className="mx-note" style={{ margin: 0 }}>{c.note}</p> : null}
      <ProfitLines profit={{ ...data, comparedWith: { from: c.from, to: c.to } }} money={(n) => (moneyAllowed() ? `${data.currency} ${plain(n)}` : plain(n))} quiet={quiet} />
    </div>
  );
}

function Profit({ profit, money, quiet }: { profit: ReviewProfit | Unavailable; money: Money; quiet: boolean }) {
  return (
    <section aria-label="What you kept" data-testid="review-profit">
      <h3 className="mx-section-title">What you kept</h3>
      {isUnavailable(profit) ? <Missing name="profit" why={profit.unavailable} /> : <ProfitLines profit={profit} money={money} quiet={quiet} />}
    </section>
  );
}

function ProfitLines({ profit, money, quiet }: { profit: ReviewProfit; money: Money; quiet: boolean }) {
  const missing = profit.lines.filter((l) => l.value === null).map((l) => l.label.replace(/^Less /, "").toLowerCase());
  return (
        <>
          <ul className="mx-review-profit" aria-label={quiet ? "What you kept" : `What you kept, compared with ${datesText(profit.comparedWith)}`}>
            {[...profit.lines, profit.netProfit].map((l) => <li key={l.key} data-net={l === profit.netProfit || undefined} data-testid={`review-profit-${l.key}`}><span>{l.label}</span><span>{l.value === null ? unknown() : money(l.value)}</span><Change line={l} quiet={quiet} /></li>)}
          </ul>
          {profit.netProfit.value === null ? <p className="mx-note" data-testid="review-profit-missing">{missing.length ? `Net profit is Unknown because some of these are not complete: ${missing.join(", ")}.` : "Net profit is Unknown because some costs are not complete."}</p> : null}
          {profit.marginPct !== null ? <p className="mx-note">You kept {profit.marginPct}% of net sales.</p> : null}
          {profit.notes.map((n) => <p key={n} className="mx-note">{n}</p>)}
          {quiet ? null : <p className="mx-note">Changes are against {datesText(profit.comparedWith)}.</p>}
        </>
  );
}

export function ReviewSections({ review, links = true }: { review: ReviewContent; /** Off on a public link: no paths into the app. */ links?: boolean }) {
  const headline = review.headline, top = review.topProducts, watch = review.watchlist, goals = review.goals, decisions = review.decisions, delivery = review.delivery, { money, code } = moneyOf(review, links);
  const compared = review.comparison, quiet = compared?.complete === false;
  // Only the store itself can set a goal, so an outside reader is not told where.
  const notSet = links ? "Not set. Set one in Brain." : "Not set.";
  // With something to do above and no product to look at, an empty list says nothing.
  const hideWatch = Array.isArray(watch) && watch.length === 0 && Array.isArray(review.actions) && review.actions.length > 0;
  return (
    <div className="mx-stack" data-testid="review-page">
      {code ? null : <p className="mx-note" style={{ margin: 0 }} data-testid="review-no-currency">Amounts are in the store&apos;s own currency.</p>}
      {review.actions ? <Actions actions={review.actions} links={links} /> : null}
      {review.profit ? <MoneyGate title="What you kept" what="Sales, costs and net profit of the period."><Profit profit={review.profit} money={money} quiet={quiet} /></MoneyGate> : null}
      <MoneyGate title="This review" what="Sales, ad spend, profit and the products behind them.">
        <section aria-label="Headline numbers" data-testid="review-headline">
          <h3 className="mx-section-title">Headline numbers</h3>
          {!headline || isUnavailable(headline) ? <Missing name="headline" why={headline && isUnavailable(headline) ? headline.unavailable : null} /> : (
            <div className="mx-grid">
              {headline.map((m) => {
                const tone = changeTone(m.goodWhen, m.changePct);
                return (
                  <div key={m.key} className="mx-metric" data-testid={`review-metric-${m.key}`}>
                    <span className="mx-metric-label">{m.label}</span>
                    <strong className="mx-metric-value">{m.value === null ? unknown() : amount(m.value, m.unit, money)}</strong>
                    {m.changePct === null && quiet ? null : <span className="mx-note" data-testid={`review-change-${m.key}`} data-tone={tone} style={{ color: tone === "good" ? "var(--mx-success)" : tone === "bad" ? "var(--mx-danger)" : undefined }}>
                      {m.changePct === null ? "No comparison" : `${pctText(m.changePct)} vs ${compared ? datesText(compared) : "the period before"}`}
                    </span>}
                    {m.previous !== null ? <span className="mx-note">Before: {amount(m.previous, m.unit, money)}</span> : null}
                  </div>
                );
              })}
            </div>
          )}
          {Array.isArray(review.why) && review.why.length > 0 ? (
            <div data-testid="review-why" style={{ marginBlockStart: "var(--mx-space-3)" }}>
              <strong>What moved the numbers</strong>
              <ul className="mx-plain">{review.why.map((message, i) => <li key={i}>{compared ? itemText({ message }, compared.to) : message}</li>)}</ul>
            </div>
          ) : null}
        </section>

        <section aria-label="Top products" data-testid="review-top-products">
          <h3 className="mx-section-title">Top products</h3>
          {!top || isUnavailable(top) ? <Missing name="topProducts" why={top && isUnavailable(top) ? top.unavailable : null} />
            : top.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No product sold in this period.</p>
            : (
              <div className="mx-table-wrap">
                <table className="mx-table">
                  <caption className="mx-visually-hidden">Top products</caption>
                  <thead><tr><th scope="col">Product</th><th scope="col" data-align="end">Units</th><th scope="col" data-align="end">Net revenue</th><th scope="col" data-align="end">Margin</th>{quiet ? null : <th scope="col" data-align="end">Change</th>}</tr></thead>
                  <tbody>
                    {top.map((p, i) => (
                      <tr key={`${p.title}-${i}`}>
                        <th scope="row">{p.title ?? "A product"}</th>
                        <td data-align="end">{p.unitsSold === null ? unknown() : p.unitsSold}</td>
                        <td data-align="end">{p.netRevenue === null ? unknown() : money(p.netRevenue)}</td>
                        <td data-align="end">{p.marginPct === null ? unknown() : `${p.marginPct}%`}</td>
                        {quiet ? null : <td data-align="end">{p.changePct === null ? <span className="mx-note">—</span> : pctText(p.changePct)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </section>

        {hideWatch ? null : <section aria-label="Products to look at" data-testid="review-watchlist">
          <h3 className="mx-section-title">Products to look at</h3>
          {!watch || isUnavailable(watch) ? <Missing name="watchlist" why={watch && isUnavailable(watch) ? watch.unavailable : null} />
            : watch.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>Nothing needs a closer look.</p>
            : (
              <ul className="mx-plain">
                {watch.map((w, i) => <li key={`${w.title}-${i}`}><Badge tone={ISSUE_TEXT[w.issue]?.tone ?? "neutral"}>{ISSUE_TEXT[w.issue]?.text ?? w.issue}</Badge> <strong>{w.title ?? "A product"}</strong> <span className="mx-note">{w.detail}</span></li>)}
              </ul>
            )}
        </section>}
      </MoneyGate>

      <section aria-label="Goals" data-testid="review-goals">
        <h3 className="mx-section-title">Goals</h3>
        {!goals || isUnavailable(goals) ? <Missing name="goals" why={goals && isUnavailable(goals) ? goals.unavailable : null} /> : (
          <ul className="mx-plain">
            <li>Target ROAS: {goals.targetRoas === null ? <span className="mx-note">{notSet}</span> : <>{goals.targetRoas.toFixed(2)}x, now {goals.roas === null ? unknown() : `${goals.roas.toFixed(2)}x`}{goals.roasMet === null ? "" : goals.roasMet ? " (met)" : " (not met)"}</>}</li>
            <li>Monthly revenue target: {goals.monthlyRevenueTarget === null ? <span className="mx-note">{notSet}</span> : <MoneyGate title="Monthly target" what="Revenue against the target."><>{money(goals.monthlyRevenueTarget)}{goals.revenueShareOfMonthlyTargetPct !== null ? `, ${goals.revenueShareOfMonthlyTargetPct}% reached` : ""}</></MoneyGate>}</li>
            {goals.revenueTargetNote ? <li className="mx-note">{goals.revenueTargetNote}</li> : null}
          </ul>
        )}
      </section>

      {/* A shared link leaves decisions out on purpose: no section is drawn for it. */}
      {decisions === undefined ? null : (
      <section aria-label="Decisions" data-testid="review-decisions">
        <h3 className="mx-section-title">Decisions</h3>
        {isUnavailable(decisions) ? <Missing name="decisions" why={decisions.unavailable} /> : (
          <div className="mx-stack">
            <div>
              <strong>Recorded in this period</strong>
              {decisions.recorded.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>Nothing recorded.</p> : <ul className="mx-plain">{decisions.recorded.map((d, i) => <li key={i}><Badge tone={d.kind === "DECISION" ? "warning" : "success"}>{d.kind === "DECISION" ? "Decision" : "Outcome"}</Badge> {d.title}{d.on ? <span className="mx-note"> · {d.on}</span> : null}</li>)}</ul>}
            </div>
            <div data-testid="review-followups">
              <strong>Results due</strong>
              {decisions.followUpsDue.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No decision is waiting for a result.</p> : <ul className="mx-plain">{decisions.followUpsDue.map((d, i) => <li key={i}><Badge tone="warning">Result due</Badge> {d.title}<span className="mx-note"> · follow up {d.followUpOn}</span></li>)}</ul>}
            </div>
          </div>
        )}
      </section>
      )}

      <section aria-label="Delivery" data-testid="review-delivery">
        <h3 className="mx-section-title">Delivery</h3>
        {!delivery ? <Missing name="delivery" why={null} />
          : delivery.state === "NEEDS_COURIER" ? <p style={{ margin: 0 }} data-testid="review-delivery-needs-courier"><Badge tone="neutral">Needs a courier</Badge> {delivery.reason ?? "Connect a courier to see delivery outcomes."}</p>
          : delivery.state === "UNAVAILABLE" ? <Missing name="delivery" why={delivery.reason ?? null} />
          : <>{delivery.summary ? <p style={{ margin: "0 0 var(--mx-space-3)" }} data-testid="review-delivery-summary">{delivery.summary}</p> : null}<DeliveryNumbers d={delivery} /></>}
      </section>
    </div>
  );
}

const DELIVERY_LABEL: Record<string, string> = { deliveryRate: "Delivery rate", refusalRate: "Refusal rate", returnToOriginRate: "Return to origin rate", averageDeliveryDays: "Average days to deliver" };
function DeliveryNumbers({ d }: { d: DeliveryPart }) {
  const rows = Object.entries(DELIVERY_LABEL).map(([k, label]) => ({ k, label, v: d[k] as { state?: string; value?: number | null; message?: string } | undefined })).filter((r) => r.v);
  if (rows.length === 0) return <p className="mx-note" style={{ margin: 0 }}>No delivery figures in this report.</p>;
  return (
    <dl className="mx-finding-meta">
      {rows.map((r) => <div key={r.k}><dt>{r.label}</dt><dd>{typeof r.v!.value === "number" ? (r.k === "averageDeliveryDays" ? `${r.v!.value.toFixed(1)} days` : `${Math.round(r.v!.value * 100)}%`) : unknown(r.v!.message)}</dd></div>)}
    </dl>
  );
}
