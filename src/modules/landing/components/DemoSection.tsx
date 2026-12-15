"use client";

import { useState } from "react";
import {
  DEMO_CONNECTIONS, DEMO_MCP, DEMO_RECEIVED, DEMO_STAGES, DEMO_TABS, SAMPLE_CAMPAIGNS, SAMPLE_DEVICES, SAMPLE_FUNNEL, SAMPLE_LABEL, SAMPLE_STATEMENT,
  SAMPLE_STOCK, SAMPLE_TIMELINE, sampleMoney, type DemoTabId,
} from "../landing-sample-data";
import { IconTile } from "./LandingIcons";

/* A tabbed Metrico window with sample data, built from the same screens the app has: the Money statement, Where the money is, the connection cards,
   ad decisions, stock, visitor journeys with devices, recommendations and the MCP connection. Nothing here is a real store's number. */

const suggestionTone = (text: string) => (text === "Room to scale" ? "green" : "neutral");

function MoneyPanel() {
  return (
    <div className="lp-demo-grid">
      <section className="lp-demo-card" aria-labelledby="demo-statement">
        <h3 id="demo-statement">Money statement</h3>
        <table className="lp-mini-table lp-statement">
          <caption className="lp-sr">Money statement with the source of each line, sample data</caption>
          <thead><tr><th scope="col">Line</th><th scope="col" className="lp-num">Amount</th><th scope="col">Source</th></tr></thead>
          <tbody>
            {SAMPLE_STATEMENT.map((row) => (
              <tr key={row.id} data-total={row.kind === "total" || undefined}>
                <th scope="row">{row.label}</th>
                <td className="lp-num">{sampleMoney(row.amount)}</td>
                <td className="lp-src">{row.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="lp-demo-stack">
        <section className="lp-demo-card" aria-labelledby="demo-flow">
          <h3 id="demo-flow">Where the money is</h3>
          <table className="lp-mini-table lp-waterfall">
            <caption className="lp-sr">Where the money is, by stage, sample data</caption>
            <thead><tr><th scope="col">Stage</th><th scope="col"><span className="lp-sr">Share of Shopify sales</span></th><th scope="col" className="lp-num">Amount</th></tr></thead>
            <tbody>
              {DEMO_STAGES.map((stage) => (
                <tr key={stage.id} data-stage={stage.id}>
                  <th scope="row"><span>{stage.label}<small>{stage.source}{stage.note ? ` · ${stage.note}` : ""}</small></span></th>
                  <td><span className="lp-track" aria-hidden="true"><span className="lp-bar" style={{ inlineSize: `${stage.share ?? 0}%` }} /></span></td>
                  <td className="lp-num">{stage.id === "gateway" || stage.id === "courier" ? <><small className="lp-atleast">At least</small> {stage.value}</> : stage.value}{stage.flag === "unverified" ? <em className="lp-beta">Unverified</em> : null}</td>
                </tr>
              ))}
              <tr data-total="true"><th scope="row"><span>{DEMO_RECEIVED.label}<small>{DEMO_RECEIVED.note}</small></span></th><td /><td className="lp-num"><small className="lp-atleast">At least</small> {DEMO_RECEIVED.value}</td></tr>
            </tbody>
          </table>
        </section>
        <section className="lp-demo-card" aria-labelledby="demo-conn">
          <h3 id="demo-conn">Courier and payment gateways</h3>
          <ul className="lp-conn">
            {DEMO_CONNECTIONS.map((c) => (
              <li key={c.name}>
                <span><strong>{c.name}</strong><small>{c.detail}</small></span>
                <span className="lp-chip" data-tone={c.status === "Connected" ? "green" : "neutral"}>{c.status}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function AdsPanel() {
  return (
    <section className="lp-demo-card" aria-labelledby="demo-ads">
      <h3 id="demo-ads">Ad decisions</h3>
      <table className="lp-mini-table">
        <caption className="lp-sr">Campaigns with spend, platform-reported ROAS and a suggested next step, sample data</caption>
        <thead><tr><th scope="col">Campaign</th><th scope="col" className="lp-num">Spend</th><th scope="col" className="lp-num">ROAS<span className="lp-sr"> reported by the platform</span></th><th scope="col">Suggestion</th></tr></thead>
        <tbody>
          {SAMPLE_CAMPAIGNS.map((c) => (
            <tr key={c.name}>
              <th scope="row"><span>{c.name}<small>{c.channelName}</small></span></th>
              <td className="lp-num">{sampleMoney(c.spend)}</td>
              <td className="lp-num">{c.roas}</td>
              <td><span className="lp-chip" data-tone={suggestionTone(c.suggestion)}>{c.suggestion}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="lp-panel-note">ROAS is what each platform reports about itself. It is never added to your Shopify numbers, and Metrico never changes your campaigns.</p>
    </section>
  );
}

function StockPanel() {
  return (
    <section className="lp-demo-card" aria-labelledby="demo-stock">
      <h3 id="demo-stock">Stock and restock</h3>
      <ul className="lp-rows">
        {SAMPLE_STOCK.map((p) => (
          <li key={p.name}>
            <span className="lp-row-name">{p.name}</span>
            <span className="lp-row-meta">{p.onHand} on hand · {p.coverDays} days of cover</span>
            <span className="lp-chip" data-tone={p.tone === "warn" ? "amber" : "green"}>{p.status}</span>
          </li>
        ))}
      </ul>
      <p className="lp-panel-note">Days of cover come from recent sales. A product with no sales history shows Unknown, never 0.</p>
    </section>
  );
}

function VisitorsPanel() {
  const top = SAMPLE_FUNNEL[0].value;
  return (
    <div className="lp-demo-grid">
      <section className="lp-demo-card" aria-labelledby="demo-journeys">
        <h3 id="demo-journeys">Visitor journeys</h3>
        <ul className="lp-funnel">
          {SAMPLE_FUNNEL.map((step) => (
            <li key={step.label}>
              <span>{step.label}</span>
              <span className="lp-track" aria-hidden="true"><span className="lp-bar" style={{ inlineSize: `${Math.max(3, (step.value / top) * 100)}%` }} /></span>
              <strong>{step.value.toLocaleString("en-US")}</strong>
            </li>
          ))}
        </ul>
      </section>
      <section className="lp-demo-card" aria-labelledby="demo-devices">
        <h3 id="demo-devices">Sessions by device</h3>
        <ul className="lp-funnel">
          {SAMPLE_DEVICES.map((d) => (
            <li key={d.label}>
              <span>{d.label}</span>
              <span className="lp-track" aria-hidden="true"><span className="lp-bar" style={{ inlineSize: `${d.share}%` }} /></span>
              <strong>{d.share}%</strong>
            </li>
          ))}
        </ul>
        <p className="lp-panel-note">Visitors are matched to Shopify orders where the evidence allows it, and never guessed.</p>
      </section>
    </div>
  );
}

function AssistantPanel() {
  return (
    <div className="lp-demo-grid">
      <section className="lp-demo-card" aria-labelledby="demo-recs">
        <h3 id="demo-recs">Recommendations</h3>
        <ol className="lp-timeline lp-timeline-compact">
          {SAMPLE_TIMELINE.map((item) => (
            <li key={item.id} data-shown>
              <IconTile name={item.icon} size={36} tone={item.tone === "amber" ? "amber" : item.tone === "green" ? "green" : "neutral"} />
              <div className="lp-timeline-body">
                <span className="lp-chip" data-tone={item.tone}>{item.chip}</span>
                <strong>{item.title}</strong>
                <small>{item.detail}</small>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="lp-demo-card" aria-labelledby="demo-mcp">
        <h3 id="demo-mcp">MCP connection</h3>
        <ul className="lp-conn">
          <li>
            <span><strong>{DEMO_MCP.client}</strong><small>{DEMO_MCP.scope} access to your store</small></span>
            <span className="lp-chip" data-tone="green">Connected</span>
          </li>
        </ul>
        <p className="lp-panel-note">Last question: “{DEMO_MCP.lastAsked}”</p>
      </section>
    </div>
  );
}

export function DemoSection() {
  const [tab, setTab] = useState<DemoTabId>("money");
  const move = (event: React.KeyboardEvent, index: number) => {
    const last = DEMO_TABS.length - 1;
    const next = event.key === "ArrowRight" ? (index + 1) % DEMO_TABS.length : event.key === "ArrowLeft" ? (index + last) % DEMO_TABS.length : event.key === "Home" ? 0 : event.key === "End" ? last : null;
    if (next === null) return;
    event.preventDefault();
    setTab(DEMO_TABS[next].id);
    document.getElementById(`demo-tab-${DEMO_TABS[next].id}`)?.focus();
  };
  return (
    <section id="demo" className="lp-demo" aria-labelledby="demo-title" data-track-view="demo_view">
      <div className="lp-container">
        <header className="lp-section-head lp-head-center" data-reveal>
          <h2 id="demo-title">See it with a sample store</h2>
          <p className="lp-intro">The same screens you get after you connect, filled with made-up numbers.</p>
        </header>
        <figure className="lp-appwindow" aria-label="Metrico, shown with sample data" data-reveal>
          <div className="lp-appbar">
            <span className="lp-dots" aria-hidden="true"><i /><i /><i /></span>
            <span className="lp-apptitle">Metrico</span>
            <span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span>
          </div>
          <div className="lp-tabs lp-demo-tabs" role="tablist" aria-label="Metrico screens">
            {DEMO_TABS.map((t, index) => (
              <button key={t.id} type="button" role="tab" id={`demo-tab-${t.id}`} aria-selected={tab === t.id} aria-controls="demo-panel" tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)} onKeyDown={(event) => move(event, index)}>{t.label}</button>
            ))}
          </div>
          <div id="demo-panel" role="tabpanel" aria-labelledby={`demo-tab-${tab}`} className="lp-demo-panel">
            {tab === "money" ? <MoneyPanel /> : null}
            {tab === "ads" ? <AdsPanel /> : null}
            {tab === "stock" ? <StockPanel /> : null}
            {tab === "visitors" ? <VisitorsPanel /> : null}
            {tab === "assistant" ? <AssistantPanel /> : null}
          </div>
        </figure>
      </div>
    </section>
  );
}
