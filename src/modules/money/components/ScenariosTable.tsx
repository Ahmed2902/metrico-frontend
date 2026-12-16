"use client";

import { useEffect, useState } from "react";
import { Button, Card, EmptyState } from "@/shared/design-system";
import { guardMoney } from "@/shared/lib/money-access";
import { postScenarios, type ScenarioColumn } from "@/modules/home/overview.api";
import type { WhatIfKey } from "@/modules/business-performance/what-if.api";

const ROWS: { key: WhatIfKey; label: string }[] = [
  { key: "price", label: "Price per order" }, { key: "productCost", label: "Product cost per order" }, { key: "shippingCost", label: "Shipping cost per order" },
  { key: "paymentFees", label: "Payment fees per order" }, { key: "otherCosts", label: "Other costs per order" }, { key: "shippingCharged", label: "Shipping charged to the customer" }, { key: "deliveryRate", label: "Delivery rate (%)" },
];
const COLUMNS = 6;

/* Scenarios side by side (AHM what-if batch): up to six columns, each overriding today's per-order figures, all worked out by the server in one call. A blank box keeps today's figure; a result the server cannot work out is a dash. */
export function ScenariosTable({ storeId, currency }: { storeId: string; currency: string }) {
  const [typed, setTyped] = useState<Record<string, string>[]>(() => Array.from({ length: COLUMNS }, () => ({})));
  const [data, setData] = useState<{ today: ScenarioColumn["scenario"]; currentRoas: number | null; scenarios: ScenarioColumn[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const body = JSON.stringify(typed.map((col, i) => ({ label: `Scenario ${i + 1}`, overrides: Object.fromEntries(Object.entries(col).filter(([, v]) => v.trim() !== "" && Number.isFinite(Number(v)) && Number(v) >= 0).map(([k, v]) => [k, Number(v)])) })));
  useEffect(() => {
    let off = false;
    const t = setTimeout(() => {
      postScenarios(storeId, JSON.parse(body)).then((d) => { if (!off) { setData(d); setError(null); } }).catch((e: unknown) => { if (!off) setError(e instanceof Error ? e.message : "Could not load."); });
    }, 350);
    return () => { off = true; clearTimeout(t); };
  }, [storeId, body, n]);
  const money = guardMoney((v: number) => `${currency} ${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`);
  const dash = <span className="mx-unknown" data-value-state="unknown">—</span>;
  const cell = (v: number | null | undefined, f: (x: number) => string) => (v == null ? dash : f(v));
  const outputs: { key: string; label: string; get: (s: ScenarioColumn["scenario"]) => React.ReactNode }[] = [
    { key: "profitPerOrder", label: "Profit per order", get: (s) => cell(s.profitPerOrder, money) },
    { key: "contributionMargin", label: "Margin", get: (s) => cell(s.contributionMargin, (x) => `${Number((x * 100).toFixed(1))}%`) },
    { key: "breakEvenRoas", label: "Break-even ROAS", get: (s) => (s.neverBreaksEven ? "Never breaks even" : cell(s.breakEvenRoas, (x) => `${x.toFixed(2)}x`)) },
    { key: "breakEvenCpa", label: "Most you can pay per order", get: (s) => cell(s.breakEvenCpa, money) },
  ];
  return (
    <Card title="Scenarios" padded={false} money>
      <div className="mx-stack" data-testid="scenarios-table" style={{ padding: "var(--mx-space-3) var(--mx-space-4)" }}>
        <p className="mx-note" style={{ margin: 0 }}>Type a different figure in any column to compare. Leave a box empty to keep today&apos;s. Nothing here changes your real numbers.</p>
        {error ? <EmptyState title="Could not work out the scenarios" description={error} action={<Button onClick={() => setN(n + 1)}>Try again</Button>} /> : !data ? <p className="mx-note">Loading…</p> : (
          <div className="mx-table-wrap">
            <table className="mx-table mx-table-numeric">
              <caption className="mx-visually-hidden">Scenarios side by side</caption>
              <thead><tr><th scope="col">Per order</th><th scope="col" data-align="end">Today</th>{data.scenarios.map((s, i) => <th key={i} scope="col" data-align="end">{s.label}</th>)}</tr></thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.key} data-input={r.key}>
                    <th scope="row">{r.label}</th>
                    <td data-align="end">{cell(r.key === "price" ? data.today.price : null, money)}</td>
                    {typed.map((col, i) => <td key={i} data-align="end"><input inputMode="decimal" aria-label={`${r.label}, scenario ${i + 1}`} value={col[r.key] ?? ""} onChange={(e) => setTyped(typed.map((c, j) => (j === i ? { ...c, [r.key]: e.target.value } : c)))} style={{ inlineSize: "5.5em", textAlign: "end" }} /></td>)}
                  </tr>
                ))}
                {outputs.map((o) => (
                  <tr key={o.key} data-result={o.key}>
                    <th scope="row">{o.label}</th>
                    <td data-align="end">{o.get(data.today)}</td>
                    {data.scenarios.map((s, i) => <td key={i} data-align="end" data-testid={`scenario-${i}-${o.key}`}>{o.get(s.scenario)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}
