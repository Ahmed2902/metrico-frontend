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
  storeId: string;
  provider: AdvertisingProviderFilter;
  accountId?: string;
  currency?: string;
  currencies: string[];
  range: AnalyticsRange;
}) {
  const [selected, setSelected] = useState("");
  const activeCurrency = currency || (currencies.includes(selected) ? selected : currencies[0]);
  const resource = useApiResource(
    activeCurrency
      ? `paid-trend:${storeId}:${provider}:${accountId ?? "all"}:${activeCurrency}:${range.from}:${range.to}:${range.days}`
      : null,
    () => getAdvertisingDaily(storeId, { ...range, provider, accountId, currency: activeCurrency }),
  );
  const points = new Map(
    resource.data?.points
      .filter((point) => point.currency === activeCurrency)
      .map((point) => [point.date, point]) ?? [],
  );
  const labels: string[] = [];
  if (resource.data) {
    const end = resource.data.window.current.to;
    for (let date = resource.data.window.current.from; date <= end;) {
      labels.push(date);
      date = new Date(new Date(`${date}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);
    }
  }

  const scopeLabel = [
    provider === "ALL" ? "all connected providers" : providerLabel(provider),
    accountId ? "selected account" : null,
    activeCurrency ?? null,
  ].filter(Boolean).join(" · ");

  return (
    <ChartCard
      className="paid-trend-card"
      eyebrow="Daily performance"
      title="Spend and attributed value"
      description={`${activeCurrency ?? "Provider currency"} · Exact observed days only; missing observations remain gaps.`}
      action={
        !currency && currencies.length > 1 ? (
          <select
            aria-label="Trend currency"
            value={activeCurrency}
            onChange={(event) => setSelected(event.target.value)}
          >
            {currencies.map((code) => <option key={code}>{code}</option>)}
          </select>
        ) : (
          <span className="detail-tag">{activeCurrency ?? "No currency"}</span>
        )
      }
    >
      {resource.error ? (
        <div className="paid-trend-state paid-trend-state-error" role="alert">
          <div className="paid-trend-state-mark" aria-hidden="true">!</div>
          <div>
            <strong>Daily paid-media performance is unavailable.</strong>
            <span>The provider read failed for this scope. Existing commerce data is unaffected.</span>
          </div>
          <button className="secondary-button" type="button" onClick={() => void resource.reload()}>Retry chart</button>
        </div>
      ) : resource.loading && !resource.data ? (
        <div className="paid-trend-state" role="status">
          <div className="paid-trend-state-mark paid-trend-state-mark-loading" aria-hidden="true" />
          <div>
            <strong>Loading daily delivery…</strong>
            <span>{scopeLabel || "Reading provider-reported daily evidence."}</span>
          </div>
        </div>
      ) : points.size ? (
        <div className="paid-trend-chart">
          <SimpleLineChart
            height={250}
            labels={labels}
            yLabel={activeCurrency}
            series={[
              {
                key: "spend",
                label: "Ad spend",
                values: labels.map((date) => points.get(date)?.spend ?? null),
                tone: "paid",
                format: (value) => formatMoney(value, activeCurrency!),
              },
              {
                key: "value",
                label: "Attributed value",
                values: labels.map((date) => points.get(date)?.purchaseValue ?? null),
                tone: "commerce",
                format: (value) => formatMoney(value, activeCurrency!),
              },
            ]}
          />
        </div>
      ) : (
        <div className="paid-trend-state paid-trend-state-empty" role="status">
          <div className="paid-trend-state-mark" aria-hidden="true">—</div>
          <div>
            <strong>No delivery recorded for this scope.</strong>
            <span>{scopeLabel || "Choose a provider currency to inspect daily delivery."}</span>
          </div>
        </div>
      )}

      <div className="paid-trend-methodology">
        <span>Provider attribution</span>
        <p>Spend and attributed value stay in the provider currency. Attributed value is not relabelled as Shopify revenue and currencies are never silently combined.</p>
      </div>
    </ChartCard>
  );
}

function providerLabel(provider: AdvertisingProviderFilter) {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  if (provider === "META") return "Meta";
  return "All providers";
}
