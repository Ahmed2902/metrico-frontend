"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card, EmptyState, ScoreRing, LoadingState } from "@/shared/design-system";
import "./home-polish.css";
import { guardMoney } from "@/shared/lib/money-access";
import { dayText } from "@/modules/business-performance/ad-freshness.model";
import { getBrainCoverage, type BrainCoverage } from "@/modules/settings/business-brain.api";
import { getGuardrails, type Guardrails, getHealthScore, getMonthPace, getNeedsAttention, type HealthPart, type NeedsAttention, type HealthScore, type MonthPace, type PaceFigure } from "./pace-health.api";

const FIX: Record<HealthPart["fixAt"], { label: string; href: string }> = { MONEY: { label: "Open Money", href: "/app/money" }, ADS: { label: "Open Ads", href: "/app/ads" }, DELIVERY: { label: "Open Delivery", href: "/app/orders?tab=delivery" }, COSTS: { label: "Add costs", href: "/app/settings?tab=costs" } };

function useRead<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let cancelled = false;
    load().then((d) => { if (!cancelled) { setData(d); setError(null); } }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load."); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data, error, retry: () => setN((v) => v + 1) };
}

/* Where this month is heading (AHM-295): a projection, so every figure says projected, and a figure that cannot be worked out is Unknown. With no target set only the projection shows. */
export function MonthPaceCard({ storeId }: { storeId: string }) {
  const { data, error, retry } = useRead<MonthPace>(() => getMonthPace(storeId), [storeId]);
  const cur = data && data.state === "PROJECTED" ? data.currency : "";
  const money = guardMoney((n: number) => `${cur} ${Math.round(n).toLocaleString("en-US")}`);
  const row = (label: string, f: PaceFigure, key: string) => {
    // Only a picture of how far along the month is: the figures themselves are the server's.
    const along = f.projected !== null && f.actual !== null && f.projected > 0 ? Math.max(0, Math.min(100, (f.actual / f.projected) * 100)) : null;
    return (
      <li key={key} data-pace={key} className="mx-pace-tile">
        <span className="mx-pace-label">{label}</span>
        <strong className="mx-pace-value">{f.projected === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : <>{money(f.projected)} <span className="mx-note">projected</span></>}</strong>
        <span className="mx-note">{f.actual === null ? "so far Unknown" : `${money(f.actual)} so far`}</span>
        {along !== null ? <span className="mx-pace-track" aria-hidden="true"><span style={{ inlineSize: `${along}%` }} /></span> : null}
      </li>
    );
  };
  return (
    <Card title="This month's pace" money>
      <div data-testid="month-pace">
        {error ? <EmptyState title="Could not load the month's pace" description={error} action={<Button onClick={retry}>Try again</Button>} />
          : !data ? <LoadingState lines={2} compact />
          : data.state === "TOO_EARLY" ? <p className="mx-note" style={{ margin: 0 }} data-testid="pace-too-early">{data.reason}</p>
          : (
            <div className="mx-stack">
              <p className="mx-note" style={{ margin: 0 }}>Day {data.daysElapsed} of {data.daysInMonth}{data.weekdayAdjusted ? ", adjusted for the days of the week" : ""}. This is a projection, not a result.</p>
              <ul className="mx-plain mx-pace-grid" aria-label="Projected figures for the month">
                {row("Sales", data.sales, "sales")}{row("Ad spend", data.adSpend, "adSpend")}{data.adVat && data.adVat.actual !== 0 ? <li data-pace="adVat" className="mx-pace-tile"><span className="mx-pace-label">VAT on ad bills</span><strong className="mx-pace-value">{data.adVat.actual === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : money(data.adVat.actual)} <span className="mx-note">so far</span></strong><span className="mx-note">A cost, because you do not get VAT back</span></li> : null}{row("Profit after ads", data.contributionAfterAds, "contributionAfterAds")}{row("Net profit", data.netProfit, "netProfit")}
              </ul>
              {data.adSpendKnownThrough ? <p className="mx-note" style={{ margin: 0 }} data-testid="pace-ad-spend">Ad spend known up to {dayText(data.adSpendKnownThrough, data.month)}. The days after it are counted at each channel&apos;s usual daily spend.</p> : null}
              {data.target ? (
                <p style={{ margin: 0 }} data-testid="pace-target">{data.target.status === "AHEAD" ? "Ahead of" : data.target.status === "BEHIND" ? "Behind" : "On pace for"} your target{data.target.target !== null ? ` of ${money(data.target.target)}` : ""}{data.target.gap !== null && data.target.status !== "ON_PACE" ? `, ${money(Math.abs(data.target.gap))} ${data.target.status === "AHEAD" ? "over" : "short"}` : ""}.</p>
              ) : <p className="mx-note" style={{ margin: 0 }} data-testid="pace-no-target">No target is set, so only the projection is shown.</p>}
            </div>
          )}
      </div>
    </Card>
  );
}

/* The health score (AHM-297): one number out of 100 from the parts that can be judged, with the parts left out greyed and their reason, never as 0. */
export function HealthScoreCard({ storeId }: { storeId: string }) {
  const { data, error, retry } = useRead<HealthScore>(() => getHealthScore(storeId), [storeId]);
  return (
    <Card title="Month health" money>
      <div data-testid="health-score">
        {error ? <EmptyState title="Could not load the health score" description={error} action={<Button onClick={retry}>Try again</Button>} />
          : !data ? <LoadingState lines={2} compact />
          : (
            <div className="mx-stack">
              <div className="mx-health-head">
                <ScoreRing value={data.score === null ? null : Math.round(data.score)} label={data.score === null ? "no score" : "out of 100"} tone={data.score === null ? "accent" : data.score >= 70 ? "success" : data.score >= 40 ? "warning" : "danger"} size={104} />
                <p style={{ margin: 0 }}>
                  <strong className="mx-costs-value" data-testid="health-number">{data.score === null ? "Not enough data" : Math.round(data.score)}</strong>
                  {data.score !== null ? <span className="mx-note"> out of 100</span> : null} <span className="mx-note" data-testid="health-basis">{data.basedOn.label}</span>
                </p>
              </div>
              {data.label ? <p style={{ margin: 0 }} data-testid="health-label"><strong>{data.label}</strong>{data.delta !== null && data.delta !== undefined ? <span className="mx-note"> {data.delta > 0 ? "+" : data.delta < 0 ? "−" : ""}{Math.abs(Math.round(data.delta))} {data.deltaNote ?? "this month"}</span> : null}</p> : null}
              {data.groups?.length ? (
                <ul className="mx-plain mx-health-groups" aria-label="Health by area" data-testid="health-groups">
                  {data.groups.map((g) => (
                    <li key={g.key} data-group={g.key}>
                      <span className="mx-health-row"><span>{g.label}</span><strong>{g.score === null ? "—" : Math.round(g.score)}</strong></span>
                      <span className="mx-health-track" aria-hidden="true"><span className="mx-health-bar" data-tone={g.score === null ? "none" : g.score >= 70 ? "good" : g.score >= 40 ? "mid" : "bad"} style={{ inlineSize: `${g.score === null ? 0 : Math.max(2, Math.min(100, g.score))}%` }} /></span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {data.strongest ? <p style={{ margin: 0 }} data-testid="health-strongest"><span className="mx-note">Strongest</span> <strong>{data.strongest.label}</strong> {data.strongest.display ? <span>{data.strongest.display}</span> : null}</p> : null}
              {data.mainRisk ? <p style={{ margin: 0 }} data-testid="health-main-risk"><span className="mx-note">Main risk</span> <strong>{data.mainRisk.label}</strong> {data.mainRisk.display ? <span>{data.mainRisk.display}</span> : null}</p> : null}
              <ul className="mx-plain mx-health-parts" aria-label="Parts of the health score">
                {data.parts.map((p) => (
                  <li key={p.key} data-part={p.key} data-left-out={p.leftOut ? "true" : undefined} style={p.leftOut ? { opacity: 0.6 } : undefined}>
                    <span>{p.label}</span> {p.leftOut ? <span className="mx-note" data-testid={`left-out-${p.key}`}>Left out: {p.leftOut}</span> : <><strong>{p.score === null ? "Unknown" : Math.round(p.score)}</strong> <span className="mx-note">{p.valueLabel ?? ""}</span></>}
                    {!p.leftOut && data.weakestPart === p.key ? <> <Link className="mx-card-link" href={FIX[p.fixAt].href}>{FIX[p.fixAt].label}</Link></> : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
      </div>
    </Card>
  );
}

/* Orders that need attention (AHM-314): unfulfilled orders that have waited too long, with their numbers and a link to Shopify. Risky orders are Not available yet, never 0. */
export function NeedsAttentionCard({ storeId }: { storeId: string }) {
  const { data, error, retry } = useRead<NeedsAttention>(() => getNeedsAttention(storeId), [storeId]);
  return (
    <Card title="Orders that need attention">
      <div data-testid="needs-attention">
        {error ? <EmptyState title="Could not load orders that need attention" description={error} action={<Button onClick={retry}>Try again</Button>} />
          : !data ? <LoadingState lines={2} compact />
          : (
            <ul className="mx-plain mx-attention">
              {data.checks.map((c) => c.key === "RISKY_ORDERS" ? (
                <li key={c.key} data-check={c.key}><strong>Risky orders</strong> <span className="mx-note" data-testid="risky-not-available">Not available yet. {c.reason}</span></li>
              ) : (
                <li key={c.key} data-check={c.key}>
                  <strong>{c.title}</strong>{" "}
                  {c.count === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : c.count === 0 ? <span className="mx-note">None open for more than {c.hours} hours.</span> : (
                    <span className="mx-note">{c.count} open for more than {c.hours} hours{c.oldestHoursOpen !== null ? `, the oldest for ${Math.round(c.oldestHoursOpen)} hours` : ""}: {c.orderNumbers.join(", ")}{c.count > c.orderNumbers.length ? ` and ${c.count - c.orderNumbers.length} more` : ""}.</span>
                  )}
                  {c.count ? (c.adminUrl ? <> <a className="mx-card-link" href={c.adminUrl} target="_blank" rel="noreferrer">Open in Shopify</a></> : null) : null}
                </li>
              ))}
            </ul>
          )}
      </div>
    </Card>
  );
}

/* Guardrails (AHM-292): a limit that is crossed is an alert above the other recommendations; Unknown is not "fine"; a limit that needs a courier says so. With none set it stays out of the way. */
export function GuardrailAlerts({ storeId }: { storeId: string }) {
  const { data } = useRead<Guardrails>(() => getGuardrails(storeId), [storeId]);
  if (!data || !data.anySet) return null;
  const cur = data.currency;
  const isPct = (k: string) => k !== "MIN_CASH_POSITION" && !k.startsWith("MAX_DAILY_AD_SPEND");
  const money = guardMoney((n: number) => `${cur} ${Math.round(n).toLocaleString("en-US")}`);
  const val = (k: string, n: number | null) => (n === null ? "Unknown" : isPct(k) ? `${Number(n.toFixed(1))}%` : money(n));
  const shown = data.items.filter((i) => i.state === "CROSSED" || i.state === "UNKNOWN" || i.state === "NEEDS_COURIER");
  if (shown.length === 0) return null;
  return (
    <section aria-label="Guardrails" className="mx-stack" data-testid="guardrail-alerts">
      {shown.map((i) => (
        <div key={i.key} role={i.state === "CROSSED" ? "alert" : "status"} className="mx-card" data-guardrail={i.key} data-state={i.state} style={{ padding: "var(--mx-space-3) var(--mx-space-4)" }}>
          <strong>{i.title}</strong>{" "}
          {i.state === "CROSSED" ? <span>Limit {val(i.key, i.limit)}, now {val(i.key, i.actual)}{i.daysOver ? `, over on ${i.daysOver} ${i.daysOver === 1 ? "day" : "days"}` : ""}{i.amountAtStake !== null ? `. About ${money(i.amountAtStake)} at stake.` : "."}</span>
            : i.state === "NEEDS_COURIER" ? <span className="mx-note">Connect a courier to use this limit.</span>
            : <span className="mx-note" data-testid="guardrail-unknown">We cannot tell yet whether this limit is crossed.{i.message ? ` ${i.message}` : ""}</span>}
        </div>
      ))}
    </section>
  );
}

const BRAIN_TAB: Record<BrainCoverage["questions"][number]["where"], string> = { GOALS: "goals", SEASONALITY: "seasonality", AD_POLICY: "ad-policy", PRODUCT_FACTS: "product-facts", RULES: "rules", COMPETITORS: "competitors", PERSONAS: "personas", BRAND_VOICE: "brand-voice", COSTS: "" };
const whereHref = (w: keyof typeof BRAIN_TAB) => (w === "COSTS" ? "/app/settings?tab=costs" : `/app/brain#brain-${BRAIN_TAB[w]}`);

/* How much your AI knows about the business (AHM-291): the server's one-line summary, and the few questions that would unlock the most. */
export function BrainCoverageCard({ storeId }: { storeId: string }) {
  const { data, error, retry } = useRead<BrainCoverage>(() => getBrainCoverage(storeId), [storeId]);
  return (
    <Card title="What your AI knows" actions={<Link className="mx-card-link" href="/app/brain">Open Business Brain</Link>}>
      <div data-testid="brain-coverage">
        {error ? <EmptyState title="Could not load Business Brain coverage" description={error} action={<Button onClick={retry}>Try again</Button>} />
          : !data ? <LoadingState lines={2} compact />
          : (
            <div className="mx-stack">
              <p style={{ margin: 0 }} data-testid="brain-coverage-summary"><strong>{data.summary}</strong></p>
              {data.questions.length ? (
                <ul className="mx-plain mx-questions" aria-label="Questions that would help most">
                  {data.questions.slice(0, 3).map((q) => (
                    <li key={q.topic + q.question}><Link href={whereHref(q.where)}>{q.question}</Link> <span className="mx-note">{q.unlocks}</span></li>
                  ))}
                </ul>
              ) : <p className="mx-note" style={{ margin: 0 }}>Nothing more to add right now.</p>}
            </div>
          )}
      </div>
    </Card>
  );
}
