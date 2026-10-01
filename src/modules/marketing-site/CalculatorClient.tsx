"use client";

import { useMemo, useState } from "react";
import type { CalculatorDefinition } from "./calculators";

type Result = { primary: string; secondary?: string; note: string };

function number(value: string) { return value.trim() ? Number(value) : Number.NaN; }
function money(value: number) { return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(value); }
function ratio(value: number) { return Number.isFinite(value) ? `${value.toFixed(2)}×` : "Unavailable"; }

function calculate(slug: string, values: Record<string, string>): Result | null {
  if (Object.values(values).some(value => !value.trim() || !Number.isFinite(Number(value)) || Number(value) < 0)) return null;
  const v = (key: string) => number(values[key] ?? "");
  if (slug === "roas-calculator") {
    if (v("spend") <= 0) return null;
    return { primary: ratio(v("revenue") / v("spend")), note: "Provider ROAS describes attributed revenue per unit of spend. It does not by itself prove Shopify profitability or incrementality." };
  }
  if (slug === "mer-calculator") {
    if (v("spend") <= 0) return null;
    return { primary: ratio(v("revenue") / v("spend")), note: "Use only compatible spend and the same date/currency scope as the store revenue." };
  }
  if (slug === "break-even-roas-calculator") {
    if (v("price") <= 0) return null;
    const contribution = v("price") - v("cogs") - v("variable");
    const margin = contribution / v("price");
    if (margin <= 0) return { primary: "No positive break-even ROAS", secondary: `${(margin * 100).toFixed(1)}% margin before ads`, note: "The entered variable economics leave no positive contribution available for advertising." };
    return { primary: ratio(1 / margin), secondary: `${(margin * 100).toFixed(1)}% contribution margin before ads`, note: "This is a variable-economics break-even estimate before fixed overhead, tax, financing, and costs you did not enter." };
  }
  if (slug === "cpa-calculator") {
    if (v("acquisitions") <= 0) return null;
    return { primary: money(v("spend") / v("acquisitions")), note: "This CPA uses the acquisition count you entered. Provider-attributed acquisitions can differ from Shopify orders." };
  }
  if (slug === "contribution-margin-calculator") {
    if (v("revenue") <= 0) return null;
    const beforeAds = v("revenue") - v("cogs") - v("variable");
    const afterAds = beforeAds - v("spend");
    const rate = v("revenue") > 0 ? (afterAds / v("revenue")) * 100 : 0;
    return { primary: money(afterAds), secondary: `${rate.toFixed(1)}% contribution margin after ads · ${money(beforeAds)} before ads`, note: "Only include ad spend that is compatible with the revenue scope. Shared or unmapped spend should not be forced into a product-level calculation." };
  }
  if (slug === "inventory-runway-calculator") {
    if (v("velocity") <= 0) return null;
    const days = v("stock") / v("velocity");
    return { primary: `${days.toFixed(1)} days`, secondary: `${Math.max(0, v("stock")).toFixed(0)} units at ${v("velocity").toFixed(2)} units/day`, note: "This is current-velocity days of cover, not a forecast. Demand, replenishment, seasonality, and promotions can change the realized runway." };
  }
  return null;
}

export function CalculatorClient({ calculator }: { calculator: CalculatorDefinition }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const result = useMemo(() => calculator.inputs.every(input => values[input.key]?.trim() && Number.isFinite(Number(values[input.key])) && Number(values[input.key]) >= 0) ? calculate(calculator.slug, values) : null, [calculator, values]);

  return <div className="grid gap-6 lg:grid-cols-[1fr_.82fr]">
    <div className="rounded-[28px] border border-white/10 bg-white/[0.025] p-6 md:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        {calculator.inputs.map((input) => <label key={input.key} className="block"><span className="mb-2 block text-sm font-medium text-zinc-300">{input.label}</span><div className="relative"><input inputMode="decimal" value={values[input.key] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [input.key]: event.target.value }))} placeholder={input.placeholder} className="min-h-12 w-full rounded-2xl border border-white/10 bg-[#101012] px-4 py-3 text-base text-white outline-none transition placeholder:text-zinc-700 focus:border-white/30" />{input.suffix ? <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-zinc-600">{input.suffix}</span> : null}</div></label>)}
      </div>
      <p className="mt-7 border-t border-white/10 pt-5 font-mono text-xs leading-6 text-zinc-500">{calculator.formula}</p>
    </div>
    <div className="flex min-h-[260px] flex-col justify-between rounded-[28px] border border-[#567565]/25 bg-[#00372e] p-7 md:p-9" aria-live="polite">
      <div><span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">Result</span><strong className="mt-5 block text-5xl font-bold tracking-[-0.055em] text-white md:text-6xl">{result?.primary ?? "Enter values"}</strong>{result?.secondary ? <p className="mt-4 text-sm leading-6 text-white/65">{result.secondary}</p> : null}</div>
      <p className="mt-8 text-sm leading-6 text-white/55">{result?.note ?? "The calculator will show a result once the required denominator or baseline is greater than zero."}</p>
    </div>
  </div>;
}
