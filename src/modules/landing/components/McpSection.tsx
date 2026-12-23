"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { ASK_ADS, ASK_MONEY, ASK_PARCELS, ASK_STOCK, SAMPLE_LABEL } from "../landing-sample-data";

/* Ask your store: pick a question a merchant really asks and see the answer an assistant gives through Metrico, each drawn the way that answer is best read.
   Every tool named here is a real read-only Metrico MCP tool. Sample numbers. An answer plays once when it is picked; with reduced motion it is simply there. */

function MoneyAnswer() {
  return (
    <>
      <p className="lp-ask-lead"><strong>{ASK_MONEY.left}</strong> <span>kept from {ASK_MONEY.net} of net revenue</span></p>
      <div className="lp-ask-split" aria-hidden="true">{ASK_MONEY.parts.map((part) => <i key={part.id} data-part={part.id} style={{ flexGrow: part.amount }} />)}</div>
      <dl className="lp-ask-key">{ASK_MONEY.parts.map((part) => <div key={part.id} data-part={part.id}><dt>{part.label}</dt><dd>{part.value}</dd></div>)}</dl>
    </>
  );
}

function AdsAnswer() {
  return (
    <>
      <p className="lp-ask-lead"><strong>Prospecting</strong> <span>spends the most and is the only one below break-even</span></p>
      <ul className="lp-ask-rows" data-kind="ads">
        {ASK_ADS.rows.map((row) => (
          <li key={row.name} data-tone={row.tone}>
            <span>{row.name}<small>{row.channel} · {row.spend} spent</small></span><strong>{row.roas}×</strong>
            <i aria-hidden="true"><b style={{ inlineSize: `${(row.roas / ASK_ADS.scale) * 100}%` }} /><u style={{ insetInlineStart: `${(ASK_ADS.breakEven / ASK_ADS.scale) * 100}%` }} /></i>
          </li>
        ))}
      </ul>
      <p className="lp-ask-foot">The line marks your break-even ROAS, {ASK_ADS.breakEven}×. ROAS is what each platform reports.</p>
    </>
  );
}

function StockAnswer() {
  return (
    <>
      <p className="lp-ask-lead"><strong>Linen shirt</strong> <span>runs out in 3 days, and its ads are still running</span></p>
      <ul className="lp-ask-rows">
        {ASK_STOCK.map((row) => (
          <li key={row.name} data-tone={row.tone}>
            <span>{row.name}<small>{row.note}</small></span><strong>{row.days} days</strong>
            <i aria-hidden="true"><b style={{ inlineSize: `${(row.days / 30) * 100}%` }} /></i>
          </li>
        ))}
      </ul>
    </>
  );
}

function ParcelsAnswer() {
  return (
    <>
      <p className="lp-ask-lead"><strong>{ASK_PARCELS.cost}</strong> <span>in delivery and return fees, for {ASK_PARCELS.refused} refused parcels out of {ASK_PARCELS.sent}</span></p>
      <div className="lp-ask-parcels" aria-hidden="true">{Array.from({ length: ASK_PARCELS.sent }, (_, i) => <i key={i} data-refused={i >= ASK_PARCELS.sent - ASK_PARCELS.refused || undefined} />)}</div>
      <p className="lp-ask-foot">Each square is one parcel sent. Orange ones came back.</p>
    </>
  );
}

const QUESTIONS: { id: string; question: string; tool: string; reads: string; answer: ReactNode }[] = [
  { id: "money", question: "What did I really make last week, after ads?", tool: "metrico_get_money_summary", reads: "your money statement", answer: <MoneyAnswer /> },
  { id: "parcels", question: "How much did refused parcels cost me last month?", tool: "metrico_get_delivery", reads: "your courier's deliveries", answer: <ParcelsAnswer /> },
  { id: "ads", question: "Which campaign should I look at first?", tool: "metrico_get_ads", reads: "your campaigns", answer: <AdsAnswer /> },
  { id: "stock", question: "What will I run out of first?", tool: "metrico_get_inventory", reads: "your stock", answer: <StockAnswer /> },
];

export function McpSection() {
  const [active, setActive] = useState(0);
  const [played, setPlayed] = useState(false); // the first answer is simply there; the ones you pick play in
  const current = QUESTIONS[active]!;
  const pick = (index: number) => { setActive(index); setPlayed(true); };
  const move = (event: KeyboardEvent, index: number) => {
    const last = QUESTIONS.length - 1;
    const to = event.key === "ArrowDown" ? (index + 1) % (last + 1) : event.key === "ArrowUp" ? (index + last) % (last + 1) : event.key === "Home" ? 0 : event.key === "End" ? last : null;
    if (to === null) return;
    event.preventDefault();
    pick(to);
    document.getElementById(`ask-tab-${QUESTIONS[to]!.id}`)?.focus();
  };
  return (
    <section id="mcp" className="lp-mcp" aria-labelledby="mcp-title">
      <div className="lp-container">
        <div className="lp-mcp-grid" data-reveal>
          <div className="lp-mcp-side">
            <header className="lp-section-head">
              <h2 id="mcp-title">Ask your store anything</h2>
              <p className="lp-intro">Connect Claude, ChatGPT or any MCP client to Metrico. Read-only: it can look, never change.</p>
            </header>
            <div className="lp-ask-list" role="tablist" aria-orientation="vertical" aria-label="Questions to ask">
              {QUESTIONS.map((item, index) => (
                <button key={item.id} type="button" role="tab" id={`ask-tab-${item.id}`} aria-selected={index === active} aria-controls="ask-panel" tabIndex={index === active ? 0 : -1} onClick={() => pick(index)} onKeyDown={(event) => move(event, index)}>
                  {item.question}
                </button>
              ))}
            </div>
          </div>
          <figure className="lp-ask" aria-label="Your assistant, shown with sample data">
            <div className="lp-window-bar"><span>Your assistant</span><span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span></div>
            <div key={current.id} id="ask-panel" role="tabpanel" aria-labelledby={`ask-tab-${current.id}`} className="lp-ask-body" data-play={played || undefined}>
              <p className="lp-ask-question">{current.question}</p>
              <p className="lp-ask-tool"><span className="lp-check" aria-hidden="true">✓</span><span>Metrico read {current.reads} <code>{current.tool}</code></span></p>
              <div className="lp-ask-answer">{current.answer}</div>
            </div>
          </figure>
        </div>
      </div>
    </section>
  );
}
