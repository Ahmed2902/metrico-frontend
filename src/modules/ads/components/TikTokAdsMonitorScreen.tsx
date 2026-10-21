"use client";

import { AnalyticsPeriodSelect, analyticsPeriodPreset, analyticsPeriodRangeKey, type AnalyticsPeriodSelection } from "@/shared/components/analytics/AnalyticsPeriodSelect";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import { isActiveStatus } from "../paid-monitoring";
import {
  getTikTokMonitor,
  type TikTokMonitorLevel,
  type TikTokMonitorMetric,
} from "../tiktok-monitor.api";

const PAGE_SIZE = 50;

export function TikTokAdsMonitorScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodPreset("LAST_30", store?.ianaTimezone ?? "UTC"));
  const [level, setLevel] = useState<TikTokMonitorLevel>("campaigns");
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const resource = useApiResource(
    storeId ? `tiktok-monitor:${storeId}:${analyticsPeriodRangeKey(period)}:${level}:${page}` : null,
    ({ fresh }) => getTikTokMonitor(storeId!, { ...period.range, days: period.range.days ?? 30, level, page, limit: PAGE_SIZE, fresh }),
  );

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const items = resource.data?.hierarchy.items ?? [];
    if (!normalized) return items;
    return items.filter((item) =>
      [item.name, item.externalId, item.parentName, item.objective]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(normalized)),
    );
  }, [query, resource.data?.hierarchy.items]);

  if (!store) return null;

  if (resource.loading && !resource.data) {
    return (
      <div className="feature-page paid-monitor-page">
        <PageHeader eyebrow="Paid demand · TikTok Ads" title="TikTok Ads monitor" description="Loading a bounded provider analytics page." />
        <div className="monitor-skeleton" aria-label="Loading TikTok monitor" />
      </div>
    );
  }

  if (resource.error || !resource.data) {
    return (
      <div className="feature-page paid-monitor-page">
        <PageHeader eyebrow="Paid demand · TikTok Ads" title="TikTok Ads monitor" description="Read-only TikTok delivery and hierarchy monitoring." />
        <StatePanel tone="error" title="TikTok monitoring is unavailable." description={resource.error ?? "No monitor response was returned."} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} />
      </div>
    );
  }

  const data = resource.data;
  if (!data.connection.configured) {
    return (
      <div className="feature-page paid-monitor-page">
        <PageHeader eyebrow="Paid demand · TikTok Ads" title="TikTok Ads monitor" description="Authorize TikTok and select an advertiser before opening provider monitoring." actions={<Link className="secondary-button" href="/app/ads">Paid overview</Link>} />
        <StatePanel eyebrow="PROVIDER SETUP" title="TikTok Ads is not ready for monitoring." description="Authorize TikTok Ads and select at least one advertiser. Metrico keeps this workspace read-only." action={<Link className="primary-button" href="/app/integrations">Open integrations</Link>} />
      </div>
    );
  }

  const currencyRows = data.summary.currencies;
  const singleCurrency = currencyRows.length === 1 ? currencyRows[0]! : null;
  const impressions = currencyRows.reduce((sum, item) => sum + item.impressions, 0);
  const clicks = currencyRows.reduce((sum, item) => sum + item.clicks, 0);
  const conversions = currencyRows.reduce((sum, item) => sum + item.conversions, 0);
  const activeVisible = data.hierarchy.items.filter((item) => isActiveStatus(item.status)).length;

  const changeLevel = (next: TikTokMonitorLevel) => {
    setLevel(next);
    setPage(1);
    setQuery("");
  };
  const changePeriod = (next: AnalyticsPeriodSelection) => {
    setPeriod(next);
    setPage(1);
  };

  return (
    <div className="feature-page paid-monitor-page">
      <PageHeader
        eyebrow="Paid demand · TikTok Ads"
        title="TikTok Ads monitor"
        description="A bounded read of TikTok hierarchy and attributed performance. Metrico does not download the advertiser's entire history for every interaction."
        actions={<><Link className="secondary-button" href="/app/ads">All paid demand</Link><button className="secondary-button" type="button" disabled={resource.loading} onClick={() => void resource.reload()}>Refresh view</button></>}
      />

      <section className="paid-monitor-hero">
        <div className="paid-monitor-provider">
          <div className="paid-provider-mark tiktok">T</div>
          <div><span>Provider connection</span><strong>TikTok Ads</strong><small>{data.connection.selectedAdvertisers} selected advertiser{data.connection.selectedAdvertisers === 1 ? "" : "s"} · synced {relativeTime(data.connection.lastSyncedAt)}</small></div>
        </div>
        <div className="paid-monitor-hero-meta">
          <StatusBadge status={data.connection.status} />
          <AnalyticsPeriodSelect value={period} timeZone={store.ianaTimezone ?? "UTC"} disabled={resource.loading} onChange={changePeriod} />
        </div>
      </section>

      <section className="metric-card-grid paid-monitor-metrics">
        <Metric label="Spend" value={singleCurrency ? formatMoney(singleCurrency.spend, singleCurrency.currency ?? "USD") : currencyRows.length > 1 ? "Multiple currencies" : "—"} detail={currencyRows.length > 1 ? "Currencies stay isolated; Metrico does not blend money." : `${data.window.days}-day provider-attributed spend`} />
        <Metric label="ROAS" value={singleCurrency?.roas == null ? "—" : `${singleCurrency.roas.toFixed(2)}×`} detail={currencyRows.length > 1 ? "Withheld across mixed currencies" : "Provider conversion value ÷ provider spend"} />
        <Metric label="Delivery" value={formatNumber(impressions)} detail={`${formatNumber(clicks)} clicks · ${formatNumber(conversions)} conversions`} />
        <Metric label="Structure" value={`${formatNumber(data.counts.campaigns)} / ${formatNumber(data.counts.ads)}`} detail="Campaigns / ads in selected advertisers" />
      </section>

      <section className="surface-card paid-monitor-surface">
        <div className="paid-monitor-toolbar">
          <div><span>Hierarchy monitor</span><h2>Only the visible hierarchy page is loaded.</h2></div>
          <div className="paid-monitor-toolbar-actions">
            <label className="monitor-search"><span className="sr-only">Search current page</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search current page" /></label>
            <div className="monitor-level-switch" role="tablist" aria-label="TikTok hierarchy level">
              <LevelButton active={level === "campaigns"} onClick={() => changeLevel("campaigns")}>Campaigns</LevelButton>
              <LevelButton active={level === "groups"} onClick={() => changeLevel("groups")}>Ad groups</LevelButton>
              <LevelButton active={level === "ads"} onClick={() => changeLevel("ads")}>Ads</LevelButton>
            </div>
          </div>
        </div>

        <div className="paid-monitor-context-strip">
          <div><span>Campaigns</span><strong>{formatNumber(data.counts.campaigns)}</strong><small>Current synced structure</small></div>
          <div><span>Ad groups</span><strong>{formatNumber(data.counts.groups)}</strong><small>Current synced structure</small></div>
          <div><span>Ads</span><strong>{formatNumber(data.counts.ads)}</strong><small>Current synced structure</small></div>
          <div><span>Visible active</span><strong>{formatNumber(activeVisible)}</strong><small>{formatNumber(data.hierarchy.items.length)} rows on this page</small></div>
        </div>

        {filteredItems.length ? (
          <div className="table-wrap">
            <table className="premium-table">
              <thead><tr><th>Entity</th><th>Status</th><th>Spend</th><th>Impressions</th><th>Clicks</th><th>Conversions</th><th>ROAS</th></tr></thead>
              <tbody>{filteredItems.map((item) => <tr key={item.id}><td><div className="v1-table-primary"><strong>{item.name}</strong><span>{item.parentName ?? item.objective ?? item.externalId}</span></div></td><td><StatusBadge status={item.status ?? "UNKNOWN"} /></td><MetricCells metric={item.metric} /></tr>)}</tbody>
            </table>
          </div>
        ) : <div className="surface-loading">No {titleCase(level)} match this page.</div>}

        <div className="paid-monitor-toolbar-actions">
          <button className="secondary-button" type="button" disabled={page <= 1 || resource.loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
          <span>Page {data.hierarchy.page} of {Math.max(1, data.hierarchy.totalPages)} · {formatNumber(data.hierarchy.total)} total</span>
          <button className="secondary-button" type="button" disabled={page >= data.hierarchy.totalPages || resource.loading} onClick={() => setPage((value) => value + 1)}>Next</button>
        </div>
      </section>

      <div className="provider-readonly-note"><span>Read-only monitoring</span><strong>Each load, tab change, page change, range change, and Refresh is one bounded business API request.</strong><p>TikTok execution remains in TikTok. Metrico reads only the page and aggregate evidence required for this monitor.</p></div>
    </div>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="metric-card"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function MetricCells({ metric }: { metric: TikTokMonitorMetric | null }) {
  if (!metric) return <><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td></>;
  const money = metric.currency ? formatMoney(metric.spend, metric.currency) : metric.spend > 0 ? "Mixed" : "—";
  return <><td>{money}</td><td>{formatNumber(metric.impressions)}</td><td>{formatNumber(metric.clicks)}</td><td>{formatNumber(metric.conversions)}</td><td>{metric.roas == null ? "—" : `${metric.roas.toFixed(2)}×`}</td></>;
}

function LevelButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button className={active ? "active" : ""} type="button" role="tab" aria-selected={active} onClick={onClick}>{children}</button>;
}
