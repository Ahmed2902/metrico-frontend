"use client";

import { useId, useState } from "react";
import { readNumber } from "../profit-calculator";
import type { Lang } from "../profit-calculator.copy";
import { TOOL_TEXT, type SearchPageCopy } from "../search-pages.copy";
import { TOOLS, missingFields, type Figure, type ToolId, type Values } from "../search-tools";

const CURRENCIES = ["EGP", "SAR", "AED", "USD", "EUR", "GBP"];

/** One small calculator: its boxes, and its answer beside them. Everything is worked out in the browser. */
export function SimpleCalculator({ id, lang, copy }: { id: ToolId; lang: Lang; copy: NonNullable<SearchPageCopy["tool"]> }) {
  const tool = TOOLS[id], t = TOOL_TEXT[lang], base = useId();
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(tool.fields.map((f) => [f.key, f.example])));
  const [currency, setCurrency] = useState("EGP");
  const [touched, setTouched] = useState(false);
  const values: Values = Object.fromEntries(tool.fields.map((f) => [f.key, readNumber(text[f.key] ?? "")]));
  // A box with text that is not a number is not an empty optional one.
  const unreadable = tool.fields.filter((f) => (text[f.key] ?? "").trim() !== "" && values[f.key] === null).map((f) => f.key);
  const missing = [...new Set([...missingFields(id, values), ...unreadable])];
  const out = missing.length ? null : tool.compute(values);
  const show = (f: Figure) => {
    if (f.value === null) return t.none;
    const n = f.value.toLocaleString("en-US", { maximumFractionDigits: f.kind === "money" && f.value >= 100 ? 0 : 2 });
    if (f.kind === "money") return <bdi dir="ltr">{currency} {n}</bdi>;
    if (f.kind === "roas") return <bdi dir="ltr">{f.value.toFixed(2)}×</bdi>;
    return <>{n} <span className="mp-unit">{f.kind === "days" ? t.days : t.units}</span></>;
  };
  return (
    <div className="mp-calc" data-testid="simple-calculator">
      <form className="mp-card" onSubmit={(e) => e.preventDefault()}>
        {tool.money || !touched ? (
          <div className="mp-calc-bar">
            {tool.money ? <label className="mp-field mp-field-inline"><span>{t.currency}</span><select value={currency} onChange={(e) => setCurrency(e.target.value)}>{CURRENCIES.map((x) => <option key={x}>{x}</option>)}</select></label> : null}
            {touched ? null : <button type="button" className="mp-link" onClick={() => { setText({}); setTouched(true); }}>{t.clear}</button>}
          </div>
        ) : null}
        {touched ? null : <p className="mp-note" data-testid="example-note">{t.example}</p>}
        <div className="mp-fields">
          {tool.fields.map((f) => (
            <div className="mp-field" key={f.key}>
              <label htmlFor={`${base}-${f.key}`}>{copy.fields[f.key]!.label}</label>
              <input id={`${base}-${f.key}`} name={f.key} dir="ltr" inputMode="decimal" autoComplete="off" value={text[f.key] ?? ""} aria-describedby={`${base}-${f.key}-hint`} onChange={(e) => { setTouched(true); setText({ ...text, [f.key]: e.target.value }); }} />
              <small id={`${base}-${f.key}-hint`}>{copy.fields[f.key]!.hint}</small>
            </div>
          ))}
        </div>
        <p className="mp-note">{t.private}</p>
      </form>
      <section className="mp-card mp-result" aria-label={t.result} aria-live="polite" data-testid="calculator-result">
        <h2>{t.result}</h2>
        {out ? (
          <>
            <dl className="mp-figures">{out.figures.map((f) => <div key={f.key} data-key={f.key} data-main={f.main || undefined}><dt>{copy.figures[f.key]!.label}</dt><dd>{show(f)}</dd><small>{copy.figures[f.key]!.hint}</small></div>)}</dl>
            {out.warning ? <p className="mp-warn" role="status">{t.warnings[out.warning]}</p> : null}
          </>
        ) : <p className="mp-note" data-testid="calculator-missing">{t.missing} {missing.map((k) => copy.fields[k]!.label).join(lang === "ar" ? "، " : ", ")}</p>}
      </section>
    </div>
  );
}
