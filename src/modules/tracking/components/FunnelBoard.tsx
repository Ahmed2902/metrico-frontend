"use client";

import { Fragment, useState, type ReactNode } from "react";
import Link from "next/link";
import { Card, ConnectCourierPrompt, EmptyState } from "@/shared/design-system";
import { ChangeChip, CollapsibleSection, GaugeCard, LineIcon, MetricCard, RankedList, TabbedCard, isUnknown } from "@/shared/design-system/kit";
import type { FunnelBoard as Board } from "@/modules/demo-data/types";
import "./funnel-board.css";
import { egp } from "@/shared/lib/display-currency";
import { RESTRICTED_TEXT, moneyAllowed } from "@/shared/lib/money-access";

const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
const pct1 = (n: number) => `${Number(n.toFixed(1))}%`;
const OUTCOME_COLOR: Record<string, string> = { delivered: "var(--mx-chart-3)", returned: "var(--mx-chart-2)", "on-the-way": "var(--mx-chart-1)" };
const pctOrDash = (n: number | null) => (n === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : pct1(n));

/** One step of the funnel as a band: as tall as its share of the visits on the left, narrowing to the next step on the right. */
function FunnelShape({ from, to }: { from: number; to: number }) {
  const half = (v: number) => Math.max(1.6, v * 50);
  const a = half(from), b = half(to);
  return <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d={`M0,${50 - a}C45,${50 - a} 55,${50 - b} 100,${50 - b}V${50 + b}C55,${50 + b} 45,${50 + a} 0,${50 + a}Z`} /></svg>;
}

/* The store funnel (AHM-320): visit to order as the hero with step bars (this against the previous), what happened after the order, where orders are lost, the channel by step table
   with expandable groups, and the visits card. Real data passes its own `lostCard`: the same list with the rates behind it, and the cancelled orders beside it. Step percentages use the funnel read's denominators: cart over visits, checkout over carts, orders over checkouts. */
export function FunnelBoardView({ board, link, lostCard }: { board: Board; link: (href: string) => string; lostCard?: ReactNode }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const top = Math.max(1, ...board.steps.map((s) => s.count.value ?? 0));
  const v = board.visits;
  return (
    <div className="mx-stack" data-testid="funnel-board">
      <Card title="Visit to order">
        <div className="mx-costs-head" data-testid="funnel-hero">
          <strong className="mx-costs-value">{isUnknown(board.visitToOrder) ? "Unknown" : pct1(board.visitToOrder.value as number)}</strong>
          <ChangeChip metric={board.visitToOrder} format={pct1} showEmpty />
          <span className="mx-note">of visits end in an order</span>
        </div>
        <ol className="mx-funnelsteps" data-testid="funnel-steps" aria-label="Funnel steps from visit to order">
          {board.steps.map((s, i) => (
            <li key={s.key} data-step={s.key} data-rate={s.rate?.value ?? ""}>
              <span className="mx-funnelsteps-top">
                <span>{s.label}</span>
                <strong>{isUnknown(s.count) ? "Unknown" : n0(s.count.value as number)} <ChangeChip metric={s.count} format={n0} /></strong>
              </span>
              <span className="mx-funnelsteps-shape" aria-hidden="true">{isUnknown(s.count) ? null : <FunnelShape from={(s.count.value as number) / top} to={((board.steps[i + 1]?.count.value ?? s.count.value) as number) / top} />}</span>
              <span className="mx-funnelsteps-track" aria-hidden="true"><span style={{ inlineSize: isUnknown(s.count) ? "0%" : `${Math.max(2, ((s.count.value as number) / top) * 100)}%` }} /></span>
              {s.rate ? <span className="mx-note">{isUnknown(s.rate) ? "Unknown" : pct1(s.rate.value as number)} of {s.key === "cart" ? "visits" : s.key === "checkout" ? "carts" : "checkouts"} <ChangeChip metric={s.rate} format={pct1} /></span> : null}
            </li>
          ))}
        </ol>
        <p className="mx-note" style={{ margin: "var(--mx-space-2) 0 0" }} data-testid="funnel-unfinished">
          Unfinished checkouts: <strong>{isUnknown(board.unfinished.count) ? "Unknown" : n0(board.unfinished.count.value as number)}</strong>
          {!isUnknown(board.unfinished.value) ? <>, worth about <strong>{egp(board.unfinished.value.value as number)}</strong> <ChangeChip metric={board.unfinished.value} format={egp} /></> : !isUnknown(board.unfinished.count) ? <>, value {moneyAllowed() ? "Unknown" : RESTRICTED_TEXT.toLowerCase()}</> : null}
        </p>
      </Card>

      <div className="mx-grid mx-grid-2">
        <Card title="What happened after the order">
          {board.afterOrder ? (
            <div data-testid="funnel-after-order">
              <GaugeCard ariaLabel="Shipments by outcome: delivered, returned, on the way" items={board.afterOrder.outcomes.map((o) => ({ key: o.key, color: OUTCOME_COLOR[o.key], label: o.label, value: o.value, share: o.share, display: n0(o.value) }))} centerValue={n0(board.afterOrder.outcomes.reduce((t, o) => t + o.value, 0))} centerLabel="shipments" formatValue={n0} />
              <p className="mx-note" style={{ margin: "var(--mx-space-2) 0 0" }}>Return rate: <strong>{isUnknown(board.afterOrder.returnRate) ? "Unknown" : pct1(board.afterOrder.returnRate.value as number)}</strong></p>
            </div>
          ) : <div data-testid="funnel-needs-courier"><EmptyState title="Shipments, deliveries and returns" description="This comes from your courier." action={<ConnectCourierPrompt href={link("/app/integrations")} />} /></div>}
        </Card>
        {lostCard ?? <Card title="Where you lose orders">
          <div data-testid="funnel-lost">{board.lost.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No source has enough visits to judge yet.</p> : <RankedList ariaLabel="Where orders are lost, biggest first" format={n0} topN={5} items={board.lost.map((l) => ({ key: l.key, name: l.label, label: l.label, metric: l.lost }))} />}</div>
        </Card>}
      </div>

      {board.channels.length ? <Card title="Channel by step" padded={false}>
        <div className="mx-table-wrap">
          <table className="mx-table mx-table-numeric" data-testid="funnel-channels">
            <caption className="mx-visually-hidden">Funnel by channel and step</caption>
            <thead><tr><th scope="col">Channel</th><th scope="col" data-align="end">Visits</th><th scope="col" data-align="end">Added to cart</th><th scope="col" data-align="end">Reached checkout</th><th scope="col" data-align="end">Ordered</th></tr></thead>
            <tbody>
              {board.channels.map((g) => (
                <Fragment key={g.key}>
                  <tr data-group={g.key}>
                    <th scope="row">{g.sources.length ? <button type="button" className="mx-link-button" aria-expanded={Boolean(open[g.key])} onClick={() => setOpen({ ...open, [g.key]: !open[g.key] })}>{open[g.key] ? "▾" : "▸"} {g.label}</button> : g.label}</th>
                    <td data-align="end">{n0(g.sessions)}</td><td data-align="end">{pctOrDash(g.cart)}</td><td data-align="end">{pctOrDash(g.checkout)}</td><td data-align="end">{pctOrDash(g.ordered)}</td>
                  </tr>
                  {open[g.key] ? g.sources.map((s) => (
                    <tr key={s.key} data-source={s.key} className="mx-funnel-source">
                      <th scope="row">{s.label}</th>
                      <td data-align="end">{n0(s.sessions)}</td><td data-align="end">{pctOrDash(s.cart)}</td><td data-align="end">{pctOrDash(s.checkout)}</td><td data-align="end">{pctOrDash(s.ordered)}</td>
                    </tr>
                  )) : null}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mx-note mx-cohort-note">{board.channelShareOf === "visits" ? "Each step is a share of all visits." : "Each step is a share of the step before it."}</p>
      </Card> : null}

      <CollapsibleSection id="funnel-visits" index={3} title="Visits and campaigns" defaultOpen>
        <div className="mx-stack" data-testid="funnel-visits">
          <div className="mx-kpis4">
            <MetricCard icon={<LineIcon name="users" />} comparison label="Visits" metric={v.sessions} format={n0} />
            <MetricCard icon={<LineIcon name="arrow" />} comparison label="One-page visits" metric={v.onePageShare} format={pct1} />
            <MetricCard icon={<LineIcon name="clock" />} comparison label="Minutes per visit" metric={v.minutesPerVisit} format={(n) => `${Number(n.toFixed(1))} min`} />
            <MetricCard icon={<LineIcon name="box" />} comparison label="Pages per visit" metric={v.pagesPerVisit} format={(n) => Number(n.toFixed(1)).toString()} />
          </div>
          {board.campaigns ? (
            <div data-testid="funnel-campaigns" className="mx-stack">
              <h3 className="mx-section-title" style={{ margin: 0 }}>Top UTM campaigns</h3>
              {board.campaigns.items.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No visit in these dates came from a link with a campaign tag (utm_campaign).</p> : (
                <div className="mx-table-wrap">
                  <table className="mx-table mx-table-numeric">
                    <caption className="mx-visually-hidden">Top UTM campaigns by visits</caption>
                    <thead><tr><th scope="col">Campaign</th><th scope="col">Source</th><th scope="col" data-align="end">Visits</th><th scope="col" data-align="end">Added to cart</th><th scope="col" data-align="end">Ordered</th></tr></thead>
                    <tbody>{board.campaigns.items.map((c) => <tr key={`${c.campaign}|${c.source}|${c.medium}`} data-campaign={c.campaign}><th scope="row">{c.campaign}</th><td>{[c.source, c.medium].filter(Boolean).join(" / ") || "Not tagged"}</td><td data-align="end">{n0(c.visits)}</td><td data-align="end">{n0(c.carts)}</td><td data-align="end">{n0(c.orders)}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
              <p className="mx-note" style={{ margin: 0 }}>{n0(board.campaigns.taggedVisits)} of {n0(board.campaigns.totalVisits)} visits carry a campaign tag.{board.campaigns.campaigns > board.campaigns.items.length ? ` The top ${board.campaigns.items.length} of ${n0(board.campaigns.campaigns)} campaigns are shown.` : ""}</p>
            </div>
          ) : null}
          <p className="mx-note" style={{ margin: 0 }}>Visits are anonymous: no names, emails, addresses or IP addresses. <Link className="mx-card-link" href={link("/app/tracking?tab=attribution")}>Open attribution</Link></p>
        </div>
      </CollapsibleSection>
    </div>
  );
}
