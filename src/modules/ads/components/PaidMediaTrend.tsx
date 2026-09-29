"use client";
import { useState } from "react";
import type { AnalyticsRange } from "@/modules/analytics/analytics.types";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney } from "@/shared/lib/format";
import { getAdvertisingDaily } from "../advertising-daily.api";
import type { AdvertisingProviderFilter } from "./AdvertisingProviderScope";

export function PaidMediaTrend({ storeId, provider, accountId, currency, currencies, range }: {
  storeId: string; provider: AdvertisingProviderFilter; accountId?: string; currency?: string;
  currencies: string[]; range: AnalyticsRange;
}) {
  const [selected, setSelected] = useState("");
  const activeCurrency = currency || (currencies.includes(selected) ? selected : currencies[0]);
  const resource = useApiResource(activeCurrency ? `paid-trend:${storeId}:${provider}:${accountId ?? "all"}:${activeCurrency}:${range.from}:${range.to}:${range.days}` : null,
    () => getAdvertisingDaily(storeId, { ...range, provider, accountId, currency: activeCurrency }));
  const points = new Map(resource.data?.points.filter((point) => point.currency === activeCurrency).map((point) => [point.date, point]) ?? []);
  const labels: string[] = [];
  if (resource.data) {
    const end = resource.data.window.current.to;
    for (let date = resource.data.window.current.from; date <= end;) {
      labels.push(date);
      date = new Date(new Date(`${date}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);
    }
  }
  return <ChartCard className="paid-trend-card" eyebrow="Daily performance" title="Spend and attributed value"
    description={`${activeCurrency ?? "Provider currency"} · Hover or use arrow keys to inspect a day. Missing observations remain gaps.`}
    action={!currency && currencies.length > 1 ? <select aria-label="Trend currency" value={activeCurrency} onChange={(event) => setSelected(event.target.value)}>{currencies.map((code) => <option key={code}>{code}</option>)}</select> : <span className="detail-tag">{activeCurrency ?? "No currency"}</span>}>
    {resource.error ? <div className="trend-empty"><p>Daily performance could not be loaded.</p><button className="secondary-button" onClick={() => void resource.reload()}>Retry chart</button></div>
      : resource.loading && !resource.data ? <div className="trend-empty" role="status">Loading daily performance…</div>
      : points.size ? <SimpleLineChart height={250} labels={labels} yLabel={activeCurrency} series={[
        {key: "spend", label: "Ad spend", values: labels.map((date) => points.get(date)?.spend ?? null), tone: "paid", format: (value) => formatMoney(value, activeCurrency!)},
        {key: "value", label: "Attributed value", values: labels.map((date) => points.get(date)?.purchaseValue ?? null), tone: "commerce", format: (value) => formatMoney(value, activeCurrency!)},
      ]} /> : <div className="trend-empty">No daily delivery recorded for this currency and period.</div>}
    <p className="detail-caption">Provider-reported attribution. Currencies are kept separate; attributed value is not unique Shopify revenue.</p>
  </ChartCard>;
}
