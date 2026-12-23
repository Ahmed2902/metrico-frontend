"use client";

import { useId, useState } from "react";
import { calculate, readNumber, type CalculatorField, type CalculatorInput } from "../profit-calculator";
import { COPY, type Lang } from "../profit-calculator.copy";

const CURRENCIES = ["EGP", "SAR", "AED", "USD", "EUR", "GBP"] as const;
const EXAMPLE: Record<CalculatorField, string> = { price: "600", productCost: "220", shippingCost: "65", shippingCharged: "50", deliveryRate: "80", returnFee: "40", paymentFee: "10", otherCost: "15", adCost: "" };
const EMPTY = Object.fromEntries(Object.keys(EXAMPLE).map((k) => [k, ""])) as Record<CalculatorField, string>;
const LOSSES = ["productCost", "shippingCost", "paymentFees", "otherCosts", "returnLoss"] as const;

/** The calculator: boxes on one side, the answer on the other, both in the page's language. Everything is worked out in the browser. */
export function ProfitCalculator({ lang }: { lang: Lang }) {
  const c = COPY[lang];
  const id = useId();
  const [text, setText] = useState(EXAMPLE);
  const [currency, setCurrency] = useState<string>("EGP");
  const [touched, setTouched] = useState(false);
  const input = Object.fromEntries(Object.entries(text).map(([k, v]) => [k, readNumber(v)])) as CalculatorInput;
  const out = calculate(input);
  // Numbers read left to right in both languages, so the sign and the currency stay with the amount.
  const money = (n: number) => `${n < 0 ? "−" : ""}${currency} ${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`;
  const amount = (n: number) => <bdi dir="ltr">{money(n)}</bdi>;
  const roas = (n: number | null) => (n === null ? c.none : <bdi dir="ltr">{n.toFixed(2)}×</bdi>);
  const names = (keys: CalculatorField[]) => keys.map((k) => c.fields[k].label).join(lang === "ar" ? "، " : ", ");
  const r = "result" in out ? out.result : null;

  return (
    <div className="mp-calc" data-testid="profit-calculator">
      <form className="mp-card" onSubmit={(e) => e.preventDefault()} aria-describedby={`${id}-note`}>
        <div className="mp-calc-bar">
          <label className="mp-field mp-field-inline"><span>{c.currency}</span>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)}>{CURRENCIES.map((x) => <option key={x}>{x}</option>)}</select>
          </label>
          {touched ? null : <button type="button" className="mp-link" onClick={() => { setText(EMPTY); setTouched(true); }}>{c.reset}</button>}
        </div>
        {touched ? null : <p className="mp-note" data-testid="example-note">{c.example}</p>}
        {c.groups.map((g) => (
          <fieldset key={g.title}>
            <legend>{g.title}</legend>
            <div className="mp-fields">
              {g.fields.map((k) => (
                <div className="mp-field" key={k}>
                  <label htmlFor={`${id}-${k}`}>{c.fields[k].label}</label>
                  <input id={`${id}-${k}`} name={k} dir="ltr" inputMode="decimal" autoComplete="off" value={text[k]} aria-describedby={`${id}-${k}-hint`} onChange={(e) => { setTouched(true); setText({ ...text, [k]: e.target.value }); }} />
                  <small id={`${id}-${k}-hint`}>{c.fields[k].hint}</small>
                </div>
              ))}
            </div>
          </fieldset>
        ))}
        <p className="mp-note" id={`${id}-note`}>{c.private}</p>
      </form>

      <section className="mp-card mp-result" aria-label={c.resultTitle} aria-live="polite" data-testid="calculator-result">
        <h2>{c.resultTitle}</h2>
        {"missing" in out ? <p className="mp-note" data-testid="calculator-missing">{c.missing} {names(out.missing)}</p> : null}
        {r ? (
          <>
            <dl className="mp-figures">
              <div data-main="true" data-key="platform"><dt>{c.platform}</dt><dd>{roas(r.platformRoas)}</dd><small>{c.platformHint}</small></div>
              <div data-key="break-even"><dt>{c.breakEven}</dt><dd>{roas(r.breakEvenRoas)}</dd><small>{c.breakEvenHint}</small></div>
              <div data-key="per-placed"><dt>{c.perPlaced}</dt><dd>{r.perPlaced > 0 ? amount(r.perPlaced) : c.none}</dd><small>{c.perPlacedHint}</small></div>
              <div data-key="per-delivered"><dt>{c.perDelivered}</dt><dd data-negative={r.perDelivered < 0 || undefined}>{amount(r.perDelivered)}</dd><small>{c.perDeliveredHint}</small></div>
              {r.profitPerPlaced === null ? null : <div data-key="after-ads"><dt>{c.afterAds}</dt><dd data-negative={r.profitPerPlaced < 0 || undefined}>{amount(r.profitPerPlaced)}</dd><small>{c.afterAdsHint}</small></div>}
            </dl>
            {r.breakEvenRoas === null ? <p className="mp-warn" role="status">{c.noMargin}</p> : null}
            {r.returnLossPerDelivered > 0 ? <p className="mp-note">{c.lossNote(`\u2066${money(r.returnLossPerDelivered)}\u2069`)}</p> : null}
            {"notCounted" in out && out.notCounted.length ? <p className="mp-warn" data-testid="not-counted">{c.notCounted} {names(out.notCounted)}</p> : null}
            <h3>{c.tableTitle}</h3>
            <table className="mp-table">
              <caption className="lp-sr">{c.tableTitle}</caption>
              <tbody>
                {(["placed", "delivered", "refused"] as const).map((k) => <tr key={k}><th scope="row">{c.rows[k]}</th><td><bdi dir="ltr">{r.per100[k].toLocaleString("en-US", { maximumFractionDigits: 1 })}</bdi></td></tr>)}
                <tr><th scope="row">{c.rows.sales}</th><td>{amount(r.per100.sales)}</td></tr>
                {r.per100.shippingCharged ? <tr><th scope="row">{c.rows.shippingCharged}</th><td>{amount(r.per100.shippingCharged)}</td></tr> : null}
                {LOSSES.filter((k) => r.per100[k] > 0).map((k) => <tr key={k} data-loss={k === "returnLoss" || undefined}><th scope="row">{c.rows[k]}</th><td>{amount(-r.per100[k])}</td></tr>)}
                <tr data-total="true"><th scope="row">{c.rows.contribution}</th><td>{amount(r.per100.contribution)}</td></tr>
              </tbody>
            </table>
          </>
        ) : null}
      </section>
    </div>
  );
}
