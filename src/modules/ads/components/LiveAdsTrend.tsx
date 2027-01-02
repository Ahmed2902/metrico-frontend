"use client";

import { humanize } from "../ads-detail.model";
import { useEffect, useState } from "react";
import { Badge, Button, Card, ChannelChip, DataTable, EmptyState, type Column, LoadingState, figure } from "@/shared/design-system";
import { EmptyChart } from "@/shared/design-system/kit";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getAdsTrend, type AdsTrend, type GoogleCampaignType, type TrendChannel, type TrendDay } from "../ads-read.api";
import { AdPerformanceChart } from "./AdPerformanceChart";
import { campaignTypeLabel, count, dayValue, money, orUnknown, percent, ratio } from "../ads-read.model";

const CHANNEL_KEY = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;
const CHANNEL_COLOR = { META: "var(--mx-chart-1)", TIKTOK: "var(--mx-chart-4)", GOOGLE_ADS: "var(--mx-chart-2)" } as const;
const METRICS = [{ key: "spend", label: "Spend" }, { key: "clicks", label: "Clicks" }, { key: "conversions", label: "Platform conversions" }] as const;
type MetricKey = (typeof METRICS)[number]["key"];

/** One column per day. A day without data is drawn as a dotted slot, never as a zero-height bar. */
function DayBars({ ch, metric, timeZone, currency }: { ch: TrendChannel; metric: MetricKey; timeZone: string; currency: string }) {
  const values = ch.days.map((d) => dayValue(d, metric));
  const max = Math.max(1, ...values.filter((v): v is number => v !== null));
  const fmt = (v: number) => (metric === "spend" ? money(v, currency) : count(v));
  const label = (d: TrendDay, v: number | null) => `${formatStoreDate(d.date, timeZone, { weekday: "short", month: "short", day: "numeric" })}: ${!d.hasData ? "no data" : v === null ? "not reported" : fmt(v)}`;
  return (
    <div className="mx-stack" style={{ gap: "var(--mx-space-1)" }}>
      <div role="img" aria-label={`${METRICS.find((m) => m.key === metric)!.label} per day for ${ch.displayLabel}. ${ch.days.length - ch.daysWithData} days have no data.`} data-testid={`trend-bars-${ch.provider}`} style={{ display: "flex", alignItems: "flex-end", gap: 2, blockSize: 120 }}>
        {ch.days.map((d, i) => {
          const v = values[i]!;
          return v === null
            ? <span key={d.date} title={label(d, v)} data-gap={d.hasData ? "unreported" : "no-data"} style={{ flex: 1, minInlineSize: 2, blockSize: 14, border: "1px dashed var(--mx-border-strong)", borderRadius: 2, alignSelf: "flex-end" }} />
            : <span key={d.date} title={label(d, v)} data-has-data="true" style={{ flex: 1, minInlineSize: 2, blockSize: `${Math.max(3, (v / max) * 100)}%`, background: CHANNEL_COLOR[ch.provider], borderRadius: 2 }} />;
        })}
      </div>
      <p className="mx-note" style={{ margin: 0 }}>Dotted slot = no data for that day (not zero){metric === "conversions" ? ", or the platform reported no conversions" : ""}.</p>
    </div>
  );
}

/* Daily delivery and platform-reported results for each channel, in one shape. Platform-reported numbers are the platform's own
   counting: they are not Shopify orders or revenue and can overlap across platforms, so they sit apart from Shopify numbers. */
export function LiveAdsTrend({ storeId, timeZone, currency }: { storeId: string; timeZone: string; currency: string }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<AdsTrend | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [metric, setMetric] = useState<MetricKey>("spend");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getAdsTrend(storeId, { from: filters.from, to: filters.to })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the daily trend."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, attempt]);

  if (error) return <EmptyState title="Could not load the daily trend" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!data) return <LoadingState />;
  if (data.state !== "OK" || data.channels.length === 0) return null; // The overview above already explains blocked and no-account.
  const cur = data.currency || currency;
  const dayCols: Column<TrendDay>[] = [
    { key: "d", header: "Day", render: (d) => formatStoreDate(d.date, timeZone, { month: "short", day: "numeric" }) },
    { key: "sp", header: "Spend", align: "end", render: (d) => (d.hasData ? orUnknown(d.spend ?? null, (n) => money(n, cur)) : <span className="mx-note">No data</span>) },
    { key: "im", header: "Impressions", align: "end", render: (d) => (d.hasData ? orUnknown(d.impressions ?? null, count) : "") },
    { key: "cl", header: "Clicks", align: "end", render: (d) => (d.hasData ? orUnknown(d.clicks ?? null, count) : "") },
    { key: "ct", header: "CTR", align: "end", render: (d) => (d.hasData ? orUnknown(d.ctr ?? null, percent) : "") },
    { key: "cp", header: "CPC", align: "end", render: (d) => (d.hasData ? orUnknown(d.cpc ?? null, (n) => money(n, cur)) : "") },
    { key: "cm", header: "CPM", align: "end", render: (d) => (d.hasData ? orUnknown(d.cpm ?? null, (n) => money(n, cur)) : "") },
    { key: "cv", header: "Platform conversions", align: "end", render: (d) => (d.hasData ? orUnknown(d.conversions ?? null, count) : "") },
    { key: "va", header: "Platform value", align: "end", render: (d) => (d.hasData ? orUnknown(d.conversionValue ?? null, (n) => money(n, cur)) : "") },
    { key: "cc", header: "Cost per conversion", align: "end", render: (d) => (d.hasData ? orUnknown(d.costPerConversion ?? null, (n) => money(n, cur)) : "") },
    { key: "ro", header: "Platform ROAS", align: "end", render: (d) => (d.hasData ? orUnknown(d.roas ?? null, ratio) : "") },
  ];
  const typeCols: Column<GoogleCampaignType>[] = [
    { key: "t", header: "Campaign type", render: (r) => campaignTypeLabel(r.campaignType) },
    { key: "c", header: "Campaigns", align: "end", render: (r) => count(r.campaigns) },
    { key: "s", header: "Spend", align: "end", render: (r) => money(r.spend, cur) },
    { key: "i", header: "Impressions", align: "end", render: (r) => count(r.impressions) },
    { key: "k", header: "Clicks", align: "end", render: (r) => count(r.clicks) },
    { key: "v", header: "Platform conversions", align: "end", render: (r) => orUnknown(r.conversions, count) },
    { key: "r", header: "Platform ROAS", align: "end", render: (r) => orUnknown(r.roas, ratio) },
  ];
  return (
    <div className="mx-stack" data-testid="ads-trend-live">
      <div className="mx-row" style={{ justifyContent: "space-between" }}>
        <h3 className="mx-section-title" style={{ margin: 0 }}>Day by day</h3>
        <label className="mx-filter-field"><span>Show</span>
          <select aria-label="Trend metric" value={metric} onChange={(e) => setMetric(e.target.value as MetricKey)}>{METRICS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select>
        </label>
      </div>
      <p className="mx-note" style={{ margin: 0 }}>Conversions and values are each platform&apos;s own counting. They are not Shopify orders or revenue and can overlap across platforms.</p>
      {data.channels.map((ch) => (
        <Card key={ch.provider} title={<span className="mx-row"><ChannelChip channel={CHANNEL_KEY[ch.provider]}>{ch.displayLabel}</ChannelChip> <Badge tone="neutral">Reported by the platform</Badge></span>}>
          {ch.daysWithData === 0 && !ch.daysInOtherCurrency ? <EmptyChart testId={`trend-${ch.provider}`} from={filters.from} to={filters.to} text={`No ad figures from ${ch.displayLabel} in these dates.`} /> : <div className="mx-stack" data-testid={`trend-${ch.provider}`}>
            {ch.totals ? (
              <dl className="mx-finding-meta" data-testid={`trend-totals-${ch.provider}`}>
                <div><dt>Spend</dt><dd>{money(ch.totals.spend, cur)}</dd></div>
                <div><dt>Impressions</dt><dd>{count(ch.totals.impressions)}</dd></div>
                <div><dt>Clicks</dt><dd>{count(ch.totals.clicks)}</dd></div>
                <div><dt>CTR</dt><dd>{figure(orUnknown(ch.totals.ctr, percent))}</dd></div>
                <div><dt>CPC</dt><dd>{figure(orUnknown(ch.totals.cpc, (n) => money(n, cur)))}</dd></div>
                <div><dt>CPM</dt><dd>{figure(orUnknown(ch.totals.cpm, (n) => money(n, cur)))}</dd></div>
                <div><dt>Conversions</dt><dd data-testid={`trend-conversions-${ch.provider}`}>{figure(orUnknown(ch.totals.conversions, count))}</dd></div>
                <div><dt>Conversion value</dt><dd>{figure(orUnknown(ch.totals.conversionValue, (n) => money(n, cur)))}</dd></div>
                <div><dt>Cost per conversion</dt><dd>{figure(orUnknown(ch.totals.costPerConversion, (n) => money(n, cur)))}</dd></div>
                <div><dt>ROAS</dt><dd>{figure(orUnknown(ch.totals.roas, ratio))}</dd></div>
              </dl>
            ) : <p className="mx-note" style={{ margin: 0 }} data-testid={`trend-nototals-${ch.provider}`}>No day of this period can be counted in your store currency, so there are no totals.</p>}
            <p className="mx-note" style={{ margin: 0 }}>{ch.daysWithData} of {ch.days.length} days have data.{ch.daysInOtherCurrency > 0 ? ` ${ch.daysInOtherCurrency === 1 ? "1 day is in another currency with no exchange rate, and is" : `${ch.daysInOtherCurrency} days are in another currency with no exchange rate, and are`} left out.` : ""}</p>
            <AdPerformanceChart storeId={storeId} scope={{ provider: ch.provider }} title={`${ch.displayLabel} by day`} testid={`chart-${ch.provider}`} />
            <DayBars ch={ch} metric={metric} timeZone={timeZone} currency={cur} />
            {ch.gaps.length ? <ul className="mx-plain" aria-label={`Not available from ${ch.displayLabel}`}>{ch.gaps.map((g) => <li key={g.metric} className="mx-note"><strong>{humanize(g.metric)}:</strong> {g.reason}</li>)}</ul> : null}
            <details>
              <summary>Every day</summary>
              <DataTable caption={`${ch.displayLabel} by day`} rows={ch.days} rowKey={(d) => d.date} columns={dayCols} />
            </details>
          </div>}
        </Card>
      ))}
      {data.googleCampaignTypes && data.googleCampaignTypes.items.length ? (
        <Card title={data.googleCampaignTypes.label} padded={false}>
          <div data-testid="google-campaign-types">
            <DataTable caption="Google Ads by campaign type" rows={data.googleCampaignTypes.items} rowKey={(r) => r.campaignType} columns={typeCols} />
            <p className="mx-note mx-cohort-note" style={{ margin: 0 }}>{data.googleCampaignTypes.note}</p>
          </div>
        </Card>
      ) : null}
      <Card title="By device">
        <p style={{ margin: 0 }} data-testid="trend-device">{data.unavailable.device.reason}</p>
      </Card>
    </div>
  );
}
