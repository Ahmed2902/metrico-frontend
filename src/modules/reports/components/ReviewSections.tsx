"use client";

import { Badge } from "@/shared/design-system";
import { MoneyGate } from "@/shared/components/MoneyGate";
import { displayCurrency, egp } from "@/shared/lib/display-currency";

/* The daily brief, weekly review and monthly review (backend review section): one page of sections, each either its data or {unavailable: reason}. Nothing is recalculated here.
   A missing number is Unknown; a change is green when it moves the good way and red when it moves the bad way. */
type Unavailable = { unavailable: string | null };
type Metric = { key: string; label: string; value: number | null; previous: number | null; changePct: number | null; goodWhen: "UP" | "DOWN" | "NONE"; state: string; unit: "MONEY" | "COUNT" | "RATIO" };
type Product = { title: string | null; unitsSold: number | null; netRevenue: number | null; marginPct: number | null; changePct: number | null };
type Watch = { title: string | null; issue: "OUT_OF_STOCK" | "LOW_STOCK" | "HIGH_RETURNS" | "STALLED" | "LOSING_MONEY"; detail: string };
type Goals = { targetRoas: number | null; roas: number | null; roasMet: boolean | null; monthlyRevenueTarget: number | null; revenueShareOfMonthlyTargetPct: number | null; revenueTargetNote: string | null };
type Decisions = { recorded: { title: string; kind: "DECISION" | "OUTCOME"; on: string | null }[]; followUpsDue: { title: string; decidedOn: string | null; followUpOn: string }[] };
type DeliveryPart = { state: string; reason?: string | null; [k: string]: unknown };
export type ReviewContent = { /** Plain lines on what moved the numbers (backend). */ why?: string[]; headline?: Metric[] | Unavailable; topProducts?: Product[] | Unavailable; watchlist?: Watch[] | Unavailable; goals?: Goals | Unavailable; decisions?: Decisions | Unavailable; delivery?: DeliveryPart };

export const hasReview = (content: unknown): content is { review: ReviewContent } => !!content && typeof content === "object" && typeof (content as { review?: unknown }).review === "object" && (content as { review?: unknown }).review !== null;

const isUnavailable = (x: unknown): x is Unavailable => !!x && typeof x === "object" && !Array.isArray(x) && "unavailable" in (x as object);
const unknown = (why?: string | null) => <span className="mx-unknown" data-value-state="unknown" title={why ?? undefined}>Unknown</span>;
const NOT_WORKED_OUT = "This part could not be worked out.";
const ISSUE_TEXT: Record<Watch["issue"], { text: string; tone: "danger" | "warning" | "neutral" }> = {
  OUT_OF_STOCK: { text: "Out of stock", tone: "danger" }, LOW_STOCK: { text: "Low stock", tone: "warning" }, HIGH_RETURNS: { text: "High returns", tone: "warning" },
  STALLED: { text: "Stalled", tone: "neutral" }, LOSING_MONEY: { text: "Losing money", tone: "danger" },
};

const amount = (n: number, unit: Metric["unit"]) => (unit === "MONEY" ? egp(n) : unit === "RATIO" ? `${n.toFixed(2)}x` : Math.round(n).toLocaleString("en-US"));
/** Green when the change is the good way, red when it is the bad way, neutral when it is not good or bad (or the direction is not known). */
export function changeTone(goodWhen: Metric["goodWhen"], changePct: number | null): "good" | "bad" | "flat" {
  if (changePct === null || changePct === 0 || goodWhen === "NONE") return "flat";
  return (changePct > 0) === (goodWhen === "UP") ? "good" : "bad";
}
const pctText = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;

function Missing({ why, name }: { why: string | null; name: string }) {
  return <p style={{ margin: 0 }} data-testid={`review-unavailable-${name}`}><Badge tone="warning">Not included</Badge> {why ?? NOT_WORKED_OUT}</p>;
}

export function ReviewSections({ review }: { review: ReviewContent }) {
  const headline = review.headline, top = review.topProducts, watch = review.watchlist, goals = review.goals, decisions = review.decisions, delivery = review.delivery;
  return (
    <div className="mx-stack" data-testid="review-page">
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
                    <strong className="mx-metric-value">{m.value === null ? unknown() : amount(m.value, m.unit)}</strong>
                    <span className="mx-note" data-testid={`review-change-${m.key}`} data-tone={tone} style={{ color: tone === "good" ? "var(--mx-success)" : tone === "bad" ? "var(--mx-danger)" : undefined }}>
                      {m.changePct === null ? "No comparison" : `${pctText(m.changePct)} vs the period before`}
                    </span>
                    {m.previous !== null ? <span className="mx-note">Before: {amount(m.previous, m.unit)}</span> : null}
                  </div>
                );
              })}
            </div>
          )}
          {Array.isArray(review.why) && review.why.length > 0 ? (
            <div data-testid="review-why" style={{ marginBlockStart: "var(--mx-space-3)" }}>
              <strong>What moved the numbers</strong>
              <ul className="mx-plain">{review.why.map((line, i) => <li key={i}>{line}</li>)}</ul>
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
                  <thead><tr><th scope="col">Product</th><th scope="col" data-align="end">Units</th><th scope="col" data-align="end">Net revenue</th><th scope="col" data-align="end">Margin</th><th scope="col" data-align="end">Change</th></tr></thead>
                  <tbody>
                    {top.map((p, i) => (
                      <tr key={`${p.title}-${i}`}>
                        <th scope="row">{p.title ?? "A product"}</th>
                        <td data-align="end">{p.unitsSold === null ? unknown() : p.unitsSold}</td>
                        <td data-align="end">{p.netRevenue === null ? unknown() : egp(p.netRevenue)}</td>
                        <td data-align="end">{p.marginPct === null ? unknown() : `${p.marginPct}%`}</td>
                        <td data-align="end">{p.changePct === null ? <span className="mx-note">—</span> : pctText(p.changePct)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </section>

        <section aria-label="Watchlist" data-testid="review-watchlist">
          <h3 className="mx-section-title">Watchlist</h3>
          {!watch || isUnavailable(watch) ? <Missing name="watchlist" why={watch && isUnavailable(watch) ? watch.unavailable : null} />
            : watch.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>Nothing needs a closer look.</p>
            : (
              <ul className="mx-plain">
                {watch.map((w, i) => <li key={`${w.title}-${i}`}><Badge tone={ISSUE_TEXT[w.issue]?.tone ?? "neutral"}>{ISSUE_TEXT[w.issue]?.text ?? w.issue}</Badge> <strong>{w.title ?? "A product"}</strong> <span className="mx-note">{w.detail}</span></li>)}
              </ul>
            )}
        </section>
      </MoneyGate>

      <section aria-label="Goals" data-testid="review-goals">
        <h3 className="mx-section-title">Goals</h3>
        {!goals || isUnavailable(goals) ? <Missing name="goals" why={goals && isUnavailable(goals) ? goals.unavailable : null} /> : (
          <ul className="mx-plain">
            <li>Target ROAS: {goals.targetRoas === null ? <span className="mx-note">Not set. Set one in Brain.</span> : <>{goals.targetRoas.toFixed(2)}x, now {goals.roas === null ? unknown() : `${goals.roas.toFixed(2)}x`}{goals.roasMet === null ? "" : goals.roasMet ? " (met)" : " (not met)"}</>}</li>
            <li>Monthly revenue target: {goals.monthlyRevenueTarget === null ? <span className="mx-note">Not set. Set one in Brain.</span> : <MoneyGate title="Monthly target" what="Revenue against the target."><>{`${displayCurrency()} ${Math.round(goals.monthlyRevenueTarget).toLocaleString("en-US")}`}{goals.revenueShareOfMonthlyTargetPct !== null ? `, ${goals.revenueShareOfMonthlyTargetPct}% reached` : ""}</></MoneyGate>}</li>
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
          : <DeliveryNumbers d={delivery} />}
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
