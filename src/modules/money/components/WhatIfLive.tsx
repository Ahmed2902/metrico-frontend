"use client";

import { useEffect, useState } from "react";
import { Button, EmptyState, LoadingState } from "@/shared/design-system";
import { CollapsibleSection } from "@/shared/design-system/kit";
import { guardMoney } from "@/shared/lib/money-access";
import { getWhatIf, type ScenarioResult, type WhatIfInput, type WhatIfKey, type WhatIfResult } from "@/modules/business-performance/what-if.api";

const FIELDS: { key: WhatIfKey; label: string; hint: string }[] = [
  { key: "price", label: "Price per order", hint: "Average order value" }, { key: "productCost", label: "Product cost per order", hint: "" }, { key: "shippingCost", label: "Shipping cost per order", hint: "" },
  { key: "paymentFees", label: "Payment fees per order", hint: "" }, { key: "otherCosts", label: "Other costs per order", hint: "" }, { key: "shippingCharged", label: "Shipping charged per order", hint: "" },
  { key: "deliveryRate", label: "Delivery rate (%)", hint: "Share of shipped orders delivered" },
];
const MAX_SAVED = 5;
type Saved = { id: number; label: string; typed: Partial<Record<WhatIfKey, string>>; result: ScenarioResult };

/* What if (AHM-296): type a different price, cost or delivery rate and see the profit per order and break-even ROAS the server works out, against today. An input the store does not
   know is Unknown and asks to be typed; a delivery rate typed without a courier is an assumption and says so. Saved scenarios stay in this browser (at most 5). */
export function WhatIfLive({ storeId }: { storeId: string }) {
  const [typed, setTyped] = useState<Partial<Record<WhatIfKey, string>>>({});
  const [data, setData] = useState<WhatIfResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const [saved, setSaved] = useState<Saved[]>([]);
  const numbers: Partial<Record<WhatIfKey, number>> = {};
  for (const [k, v] of Object.entries(typed)) { const x = Number(v); if (v !== undefined && v.trim() !== "" && Number.isFinite(x) && x >= 0) numbers[k as WhatIfKey] = x; }
  const query = JSON.stringify(numbers);
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      getWhatIf(storeId, JSON.parse(query) as Partial<Record<WhatIfKey, number>>)
        .then((d) => { if (!cancelled) { setData(d); setError(null); } })
        .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load."); });
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [storeId, query, n]);
  const cur = data?.currency ?? "";
  const money = guardMoney((v: number) => `${cur} ${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`);
  const inputOf = (k: WhatIfKey): WhatIfInput | undefined => data?.inputs.find((i) => i.key === k);
  const fmt = (k: WhatIfKey, v: number | null) => (v === null ? null : k === "deliveryRate" ? `${Number((v * 100).toFixed(1))}%` : money(v));
  const res = (label: string, key: keyof ScenarioResult, f: (v: number) => string) => {
    const t = data?.today[key] as number | null | undefined, s = data?.scenario[key] as number | null | undefined;
    return <tr key={key} data-result={key}><th scope="row">{label}</th><td data-align="end">{t == null ? <span className="mx-unknown" data-value-state="unknown">—</span> : f(t)}</td><td data-align="end" data-testid={`scenario-${key}`}>{s == null ? <span className="mx-unknown" data-value-state="unknown">—</span> : f(s)}</td></tr>;
  };
  const pct = (v: number) => `${Number((v * 100).toFixed(1))}%`;
  const x2 = (v: number) => `${v.toFixed(2)}x`;
  return (
    <CollapsibleSection id="money-what-if" index={1} title="What if" defaultOpen={false}>
      <div className="mx-stack" data-testid="what-if-live">
        {error ? <EmptyState title="Could not work out the scenario" description={error} action={<Button onClick={() => setN(n + 1)}>Try again</Button>} /> : !data ? <LoadingState lines={2} compact /> : (
          <>
            <p className="mx-note" style={{ margin: 0 }}>Type a different figure per order to see what it does to profit. Leave a box empty to keep today&apos;s. Nothing here changes your real numbers.</p>
            <div className="mx-grid mx-grid-3" role="group" aria-label="Scenario inputs">
              {FIELDS.map((f) => {
                const i = inputOf(f.key);
                const today = i ? fmt(f.key, i.today) : null;
                return (
                  <label key={f.key} className="mx-filter-field" data-input={f.key}>
                    <span>{f.label}</span>
                    <input inputMode="decimal" aria-label={f.label} placeholder={today === null ? "Type a figure" : `Today ${today}`} value={typed[f.key] ?? ""} onChange={(e) => setTyped({ ...typed, [f.key]: e.target.value })} />
                    {i && i.today === null ? <span className="mx-note" data-testid={`unknown-${f.key}`}>Not known today. Type it to include it.</span> : null}
                    {i?.state === "ASSUMED" && i.changed ? <span className="mx-note" data-testid={`assumed-${f.key}`}>Your assumption{!data.courierConnected && f.key === "deliveryRate" ? ": no courier is connected" : ""}.</span> : null}
                  </label>
                );
              })}
            </div>
            <div className="mx-table-wrap"><table className="mx-table mx-table-numeric" data-testid="what-if-results">
              <caption className="mx-visually-hidden">Today against the scenario</caption>
              <thead><tr><th scope="col">Per order</th><th scope="col" data-align="end">Today</th><th scope="col" data-align="end">Scenario</th></tr></thead>
              <tbody>
                {res("Profit per order", "profitPerOrder", money)}{res("Contribution margin", "contributionMargin", pct)}{res("Break-even ROAS", "breakEvenRoas", x2)}{res("Most you can pay per order for ads", "breakEvenCpa", money)}{res("Room before break-even ROAS", "roasHeadroom", x2)}
              </tbody>
            </table></div>
            {data.scenario.neverBreaksEven ? <p role="status" data-testid="never-breaks-even" style={{ margin: 0 }}>At these figures an order does not cover its costs, so no ROAS breaks even.</p> : null}
            {data.scenario.unknownInputs.length ? <p className="mx-note" style={{ margin: 0 }} data-testid="unknown-inputs">Left out because they are not known yet: {data.scenario.unknownInputs.join(", ")}. Type them to include them.</p> : null}
            {data.currentRoas !== null ? <p className="mx-note" style={{ margin: 0 }}>Your ROAS today: {x2(data.currentRoas)}.</p> : null}
            <div className="mx-row" style={{ gap: 8, flexWrap: "wrap" }}>
              <Button variant="secondary" disabled={Object.keys(numbers).length === 0 || saved.length >= MAX_SAVED} onClick={() => setSaved([...saved, { id: Date.now(), label: `Scenario ${saved.length + 1}`, typed: { ...typed }, result: data.scenario }])}>Save this scenario</Button>
              <Button variant="secondary" disabled={Object.keys(typed).length === 0} onClick={() => setTyped({})}>Reset</Button>
              {saved.length >= MAX_SAVED ? <span className="mx-note">You can keep 5 scenarios.</span> : null}
            </div>
            {saved.length ? (
              <div className="mx-table-wrap"><table className="mx-table mx-table-numeric" data-testid="saved-scenarios">
                <caption className="mx-visually-hidden">Saved scenarios</caption>
                <thead><tr><th scope="col">Scenario</th><th scope="col" data-align="end">Profit per order</th><th scope="col" data-align="end">Break-even ROAS</th><th scope="col" /></tr></thead>
                <tbody>
                  {saved.map((s) => (
                    <tr key={s.id} data-saved={s.id}>
                      <th scope="row">{s.label}</th>
                      <td data-align="end">{s.result.profitPerOrder === null ? "—" : money(s.result.profitPerOrder)}</td>
                      <td data-align="end">{s.result.breakEvenRoas === null ? "—" : x2(s.result.breakEvenRoas)}</td>
                      <td><button type="button" className="mx-link-button" onClick={() => setTyped(s.typed)}>Use</button> <button type="button" className="mx-link-button" onClick={() => setSaved(saved.filter((x) => x.id !== s.id))}>Remove</button></td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            ) : null}
          </>
        )}
      </div>
    </CollapsibleSection>
  );
}

