"use client";

import { BarList, Card } from "@/shared/design-system";
import { GaugeCard } from "@/shared/design-system/kit";
import "./advisor.css";

/* The top of the Advisor: how many findings are high, medium and low, and what the known ones add up to in a month, by area. A finding whose impact is not known adds nothing and is said so. */
export type AdvisorArea = { label: string; count: number; /** What the area's known findings add up to; null when none has an amount. */ amount: number | null };

export function AdvisorSummary({ high, medium, low, areas, format, unknownImpact, note }: { high: number; medium: number; low: number; areas: AdvisorArea[]; format: (n: number) => string; unknownImpact: number; /** Said when the numbers cover only part of the list. */ note?: string }) {
  const total = high + medium + low;
  if (total === 0) return null;
  const known = areas.filter((a): a is AdvisorArea & { amount: number } => a.amount !== null).sort((a, b) => b.amount - a.amount);
  const COLORS = ["var(--mx-chart-1)", "var(--mx-chart-2)", "var(--mx-chart-3)", "var(--mx-chart-4)", "var(--mx-chart-6)", "var(--mx-chart-5)"];
  return (
    <section className="mx-adv-summary" aria-label="Advisor summary" data-testid="advisor-summary">
      <Card title="What needs attention">
        <GaugeCard keepOrder
          ariaLabel={`Findings: ${high} high, ${medium} medium, ${low} low`} centerValue={String(total)} centerLabel={total === 1 ? "finding" : "findings"} formatValue={String}
          items={[{ key: "high", label: "High", value: high, share: null, display: String(high), color: "var(--mx-danger)" }, { key: "medium", label: "Medium", value: medium, share: null, display: String(medium), color: "var(--mx-chart-2)" }, { key: "low", label: "Low", value: low, share: null, display: String(low), color: "var(--mx-chart-1)" }]}
        />
      </Card>
      <Card title="Estimated impact a month" money>
        <strong className="mx-adv-money" data-testid="advisor-impact">{known.length ? format(known.reduce((t, a) => t + a.amount, 0)) : <span className="mx-unknown" data-value-state="unknown">Not known</span>}</strong>
        {known.length ? <BarList ariaLabel="Estimated impact by area" items={known.map((a, i) => ({ key: a.label, label: a.label, value: Math.max(0, a.amount), display: format(a.amount), color: COLORS[i % COLORS.length]! }))} /> : null}
        {unknownImpact > 0 ? <p className="mx-note" style={{ margin: "10px 0 0" }}>{unknownImpact} {unknownImpact === 1 ? "finding has" : "findings have"} no known amount yet.</p> : null}
        {note ? <p className="mx-note" style={{ margin: "10px 0 0" }}>{note}</p> : null}
      </Card>
    </section>
  );
}
