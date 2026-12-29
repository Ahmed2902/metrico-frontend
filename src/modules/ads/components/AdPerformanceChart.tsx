"use client";

import { useEffect, useState } from "react";
import { Button, EmptyState, PerformanceChart } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { activeAdChannels as launchFeatures } from "@/shared/config/ad-channels";
import { isChannelNotOffered, isLaunchProviderVisible } from "@/modules/analytics/launch-advertising-policy";
import { getAdvertisingDaily, type AdvertisingDailyPoint } from "../advertising-daily.api";
import { dailySeries } from "../ads-detail.model";
import { count, money } from "../ads-read.model";

/* Spend, clicks and what the platform reported, day by day, for all ads, one channel, one campaign, one ad group or one ad. The platform's own counting:
   purchases and value are not Shopify orders. Days in another currency are left out and counted, never converted. A figure the platform never reported has no line. */
export type ChartScope = { provider?: "ALL" | "META" | "TIKTOK" | "GOOGLE_ADS"; campaignId?: string; groupId?: string; adId?: string };

export function AdPerformanceChart({ storeId, scope, title, testid }: { storeId: string; scope: ChartScope; title: string; testid?: string }) {
  const { filters, timeZone } = useSharedFilters();
  const [points, setPoints] = useState<AdvertisingDailyPoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0), [refused, setRefused] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setPoints(null); setError(null); setRefused(false);
    // Wrapped so a provider that is not offered (the launch policy refuses it before any request) is an error message, not a crash.
    Promise.resolve().then(() => getAdvertisingDaily(storeId, { from: filters.from, to: filters.to, provider: scope.provider ?? "ALL", campaignId: scope.campaignId, groupId: scope.groupId, adId: scope.adId }))
      .then((r) => { if (!cancelled) setPoints(r.points); })
      .catch((e: unknown) => { if (cancelled) return; if (isChannelNotOffered(e)) setRefused(true); else setError(e instanceof Error ? e.message : "Could not load the daily chart."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, scope.provider, scope.campaignId, scope.groupId, scope.adId, attempt]);

  // A channel the store has not connected (any more) has no chart by day: the reporting layer refuses it, alone or in a total. That is said in words, not as a failure.
  if (scope.provider && scope.provider !== "ALL" && !isLaunchProviderVisible(scope.provider, launchFeatures)) return <p className="mx-note" style={{ margin: 0 }} data-testid={testid ? `${testid}-not-ready` : undefined}>This ad channel is not connected, so its chart by day is not shown.</p>;
  if (refused) return <p className="mx-note" style={{ margin: 0 }} data-testid={testid ? `${testid}-not-ready` : undefined}>These figures include an ad channel that is not connected now, so the chart by day is not shown.</p>;
  if (error) return <EmptyState title={`Could not load ${title.toLowerCase()}`} description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!points) return <p className="mx-note" style={{ margin: 0 }}>Loading the chart…</p>;
  const s = dailySeries(points);
  if (!s || s.dates.length < 2) return <p className="mx-note" style={{ margin: 0 }} data-testid={testid ? `${testid}-empty` : undefined}>{s ? "Not enough days with data to draw a chart for this period." : "No ad figures in these dates."}</p>;
  const cur = s.currency;
  const total = (v: number[]) => v.reduce((a, b) => a + b, 0);
  const metrics = [
    { key: "spend", label: "Spend", color: "var(--mx-chart-1)", values: s.spend, format: (n: number) => money(n, cur), headline: money(total(s.spend), cur), money: true },
    { key: "clicks", label: "Clicks", color: "var(--mx-chart-3)", values: s.clicks, format: (n: number) => `${count(n)} clicks`, headline: `${count(total(s.clicks))} clicks` },
    { key: "impressions", label: "Impressions", color: "var(--mx-chart-2)", values: s.impressions, format: (n: number) => count(n), headline: count(total(s.impressions)) },
    ...(s.purchases ? [{ key: "purchases", label: "Platform purchases", color: "var(--mx-chart-4)", values: s.purchases, format: (n: number) => count(n), headline: count(total(s.purchases)), note: "Reported by the platform, not Shopify orders" }] : []),
    ...(s.purchaseValue ? [{ key: "value", label: "Platform purchase value", color: "var(--mx-chart-5, var(--mx-chart-4))", values: s.purchaseValue, format: (n: number) => money(n, cur), headline: money(total(s.purchaseValue), cur), money: true, note: "Reported by the platform, not Shopify revenue" }] : []),
  ];
  return (
    <div className="mx-stack" data-testid={testid}>
      <PerformanceChart
        title={title}
        dates={s.dates}
        labels={s.dates.map((d) => formatStoreDate(d, timeZone, { month: "short", day: "numeric" }))}
        longLabels={s.dates.map((d) => formatStoreDate(d, timeZone, { weekday: "short", month: "short", day: "numeric" }))}
        metrics={metrics}
        height={220}
      />
      {s.otherCurrencyDays > 0 ? <p className="mx-note" style={{ margin: 0 }}>{`This chart is in ${cur} only. Spend in another currency, on ${s.otherCurrencyDays} ${s.otherCurrencyDays === 1 ? "day" : "days"}, is not in it.`}</p> : null}
    </div>
  );
}
