"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card, Drawer, EmptyState, LoadingState } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { guardMoney } from "@/shared/lib/money-access";
import { getExplain, type Explain, type ExplainInput, type ExplainMetricKey } from "@/modules/business-performance/explain.api";

const METRICS: { key: ExplainMetricKey; label: string }[] = [
  { key: "sales", label: "Sales" }, { key: "netProfit", label: "Net profit" }, { key: "contributionAfterAds", label: "Profit after ads" }, { key: "adSpend", label: "Ad spend" },
  { key: "roas", label: "ROAS" }, { key: "breakEvenRoas", label: "Break-even ROAS" }, { key: "deliveryRate", label: "Delivery rate" }, { key: "codCollected", label: "COD collected" },
];
const SCREEN: Record<ExplainInput["screen"], { label: string; href: string }> = { HOME: { label: "Home", href: "/app/overview" }, MONEY: { label: "Money", href: "/app/money" }, ADS: { label: "Ads", href: "/app/ads" }, DELIVERY: { label: "Delivery", href: "/app/orders?tab=delivery" }, COSTS: { label: "Costs", href: "/app/settings?tab=costs" } };
const SIGN = { 1: "+", "-1": "−", 0: "" } as const;

/** A value in the metric's own unit: money, a ratio like 2.50x, or a percent. Null is Unknown. */
export function valueText(unit: Explain["unit"], n: number | null, currency: string): string {
  if (n === null) return "Unknown";
  if (unit === "RATIO") return `${n.toFixed(2)}x`;
  if (unit === "PERCENT") return `${Number(n.toFixed(1))}%`;
  return `${currency} ${Math.round(n).toLocaleString("en-US")}`;
}

function Panel({ storeId, metric }: { storeId: string; metric: ExplainMetricKey }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<Explain | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getExplain(storeId, metric, { from: filters.from, to: filters.to }).then((d) => { if (!cancelled) setData(d); }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load."); });
    return () => { cancelled = true; };
  }, [storeId, metric, filters.from, filters.to, n]);
  if (error) return <EmptyState title="Could not explain this number" description={error} action={<Button onClick={() => setN(n + 1)}>Try again</Button>} />;
  if (!data) return <LoadingState lines={2} compact />;
  const money = guardMoney((v: number) => `${data.currency} ${Math.round(v).toLocaleString("en-US")}`);
  const cell = (i: ExplainInput) => (i.amount === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : data.unit === "AMOUNT" || i.screen !== "DELIVERY" ? money(i.amount) : String(i.amount));
  return (
    <div className="mx-stack" data-testid="explain-panel">
      <p style={{ margin: 0 }}><strong data-testid="explain-value">{valueText(data.unit, data.value, data.currency)}</strong></p>
      <p className="mx-note" style={{ margin: 0 }} data-testid="explain-formula">{data.formula}</p>
      {data.unavailable ? <EmptyState title={data.unavailable} /> : (
        <table className="mx-table mx-table-numeric" data-testid="explain-inputs">
          <caption className="mx-visually-hidden">What goes into {data.label}</caption>
          <thead><tr><th scope="col">Input</th><th scope="col" data-align="end">Amount</th><th scope="col">Fix it in</th></tr></thead>
          <tbody>
            {data.inputs.map((i) => (
              <tr key={i.key} data-input={i.key} data-sign={i.sign}>
                <th scope="row">{SIGN[String(i.sign) as keyof typeof SIGN]} {i.label}{i.sign === 0 ? <span className="mx-note"> (reference)</span> : null}</th>
                <td data-align="end">{cell(i)}</td>
                <td><Link className="mx-card-link" href={SCREEN[i.screen].href}>{SCREEN[i.screen].label}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {data.addsUp ? <p className="mx-note" style={{ margin: 0 }} data-testid="explain-adds-up">{data.addsUp.matches ? "The parts add up to the headline number." : "The parts do not add up to the headline number yet: see what is missing."}</p> : null}
      {data.missing.length ? (
        <section aria-label="Missing"><h3 className="mx-section-title">Missing</h3>
          <ul className="mx-plain" data-testid="explain-missing">{data.missing.map((m) => <li key={m.key}><strong>{m.label}</strong> <span className="mx-note">{m.reason}</span></li>)}</ul>
        </section>
      ) : null}
    </div>
  );
}

/* How it adds up (AHM-289): pick a headline number and a side panel gives its formula in words, each input with its sign and where to fix it, and what is missing. */
export function HowItAddsUp({ storeId }: { storeId: string }) {
  const [metric, setMetric] = useState<ExplainMetricKey | null>(null);
  return (
    <Card title="How it adds up" money>
      <div className="mx-row" style={{ flexWrap: "wrap", gap: 8 }} data-testid="how-it-adds-up">
        {METRICS.map((m) => <button key={m.key} type="button" className="mx-chip" aria-haspopup="dialog" onClick={() => setMetric(m.key)}>{m.label}</button>)}
      </div>
      <Drawer open={metric !== null} onClose={() => setMetric(null)} title={metric ? `How ${METRICS.find((x) => x.key === metric)!.label} adds up` : "How it adds up"}>
        {metric ? <Panel key={metric} storeId={storeId} metric={metric} /> : null}
      </Drawer>
    </Card>
  );
}
