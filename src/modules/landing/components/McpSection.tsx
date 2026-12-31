"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { ASK_ADS, ASK_PARCELS, ASK_STOCK, MONEY_STORY, SAMPLE_LABEL, storyKept, storyShare } from "../landing-sample-data";

/* Ask your store: pick a question a merchant really asks and see the answer an assistant gives through Metrico, each drawn the way that answer is best read.
   Every tool named here is a real read-only Metrico MCP tool. Sample numbers, from the same store as the rest of the page. An answer plays once when it is picked; with
   reduced motion it is simply there. */

const num = (n: number) => n.toLocaleString("en-US");
const money = (n: number) => `${MONEY_STORY.currency} ${num(n)}`;

function MoneyAnswer() {
  const parts = [...MONEY_STORY.costs, { id: "kept", label: "You kept", amount: storyKept() }];
  return (
    <>
      <p className="hp-ask-lead"><strong>{money(storyKept())}</strong> <span>kept from {money(MONEY_STORY.sold)} of sales. That’s {storyShare()}%.</span></p>
      <div className="hp-ask-split" aria-hidden="true">{parts.map((part) => <i key={part.id} data-part={part.id} style={{ flexGrow: part.amount }} />)}</div>
      <dl className="hp-ask-key">{parts.map((part) => <div key={part.id} data-part={part.id}><dt>{part.label}</dt><dd>{part.id === "kept" ? "" : "−"}{num(part.amount)}</dd></div>)}</dl>
    </>
  );
}

function AdsAnswer() {
  return (
    <>
      <p className="hp-ask-lead"><strong>{ASK_ADS.rows[0].name}</strong> <span>It spent {money(ASK_ADS.rows[0].spend)} and got no orders.</span></p>
      <ul className="hp-ask-rows">
        {ASK_ADS.rows.map((row) => (
          <li key={row.name} data-tone={row.tone}>
            <span>{row.name}<small>{row.channel} · {money(row.spend)} spent</small></span><strong>{row.roas}×</strong>
            <i aria-hidden="true"><b style={{ inlineSize: `${(row.roas / ASK_ADS.scale) * 100}%` }} /><u style={{ insetInlineStart: `${(ASK_ADS.breakEven / ASK_ADS.scale) * 100}%` }} /></i>
          </li>
        ))}
      </ul>
      <p className="hp-ask-foot">The line marks your break-even ROAS, {ASK_ADS.breakEven}×. ROAS is what each platform reports.</p>
    </>
  );
}

function StockAnswer() {
  return (
    <>
      <p className="hp-ask-lead"><strong>{ASK_STOCK.rows[0].name}</strong> <span>One left, gone in about a day, and its ads are still running.</span></p>
      <ul className="hp-ask-rows">
        {ASK_STOCK.rows.map((row) => (
          <li key={row.name} data-tone={row.tone}>
            <span>{row.name}<small>{num(row.left)} left</small></span><strong>{row.days} {row.days === 1 ? "day" : "days"}</strong>
            <i aria-hidden="true"><b style={{ inlineSize: `${(row.days / ASK_STOCK.scale) * 100}%` }} /></i>
          </li>
        ))}
      </ul>
    </>
  );
}

function ParcelsAnswer() {
  return (
    <>
      <p className="hp-ask-lead"><strong>{money(ASK_PARCELS.cost)}</strong> <span>in courier fees, for {ASK_PARCELS.back} parcels that came back out of {ASK_PARCELS.finished}.</span></p>
      <div className="hp-ask-parcels" aria-hidden="true">{Array.from({ length: ASK_PARCELS.finished }, (_, i) => <i key={i} data-back={i >= ASK_PARCELS.finished - ASK_PARCELS.back || undefined} />)}</div>
      <p className="hp-ask-foot">Each square is one parcel. Orange ones came back.</p>
    </>
  );
}

const QUESTIONS: { id: string; question: string; tool: string; reads: string; answer: ReactNode }[] = [
  { id: "money", question: "What did I really make this month?", tool: "metrico_get_money_summary", reads: "your money statement", answer: <MoneyAnswer /> },
  { id: "ads", question: "Which campaign should I look at first?", tool: "metrico_get_ads", reads: "your campaigns", answer: <AdsAnswer /> },
  { id: "parcels", question: "What did returned parcels cost me?", tool: "metrico_get_returns", reads: "your courier's returns", answer: <ParcelsAnswer /> },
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
    <section id="mcp" className="hp-mcp" aria-labelledby="mcp-title">
      <div className="lp-container">
        <header data-reveal>
          <h2 id="mcp-title">Just ask.</h2>
          <p className="hp-lead">Connect Claude, ChatGPT or any MCP client to your store. It can read your numbers and never change them.</p>
        </header>
        <div className="hp-ask-grid" data-reveal>
          <div className="hp-ask-list" role="tablist" aria-orientation="vertical" aria-label="Questions to ask">
            {QUESTIONS.map((item, index) => (
              <button key={item.id} type="button" role="tab" id={`ask-tab-${item.id}`} aria-selected={index === active} aria-controls="ask-panel" tabIndex={index === active ? 0 : -1} onClick={() => pick(index)} onKeyDown={(event) => move(event, index)}>
                {item.question}
              </button>
            ))}
          </div>
          <figure className="hp-ask" aria-label="Your assistant, shown with sample data">
            <div key={current.id} id="ask-panel" role="tabpanel" aria-labelledby={`ask-tab-${current.id}`} className="hp-ask-body" data-play={played || undefined}>
              <p className="hp-ask-question">{current.question}</p>
              <p className="hp-ask-tool">Metrico read {current.reads} <code>{current.tool}</code></p>
              <div className="hp-ask-answer">{current.answer}</div>
            </div>
            <figcaption className="hp-note">{SAMPLE_LABEL}</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
