"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  getUnifiedPaidEntities,
  unifiedListKey,
} from "@/modules/analytics/analytics.api";
import type { UnifiedPaidEntityItem } from "@/modules/analytics/unified-analytics.types";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import { useApiResource } from "@/shared/hooks/useApiResource";
import {
  ReportPanel,
  ReportGrid,
  PaginationControls,
  MetricStrip,
} from "@/shared/components/merchant/Workspace";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import {
  MarketingAdMedia,
  MarketingHeader,
  MarketingPagination,
  MarketingSearch,
  MarketingState,
  marketingListRequest,
  useMarketingScope,
  type MarketingScope,
} from "./MarketingWorkspace";
import { AdvertisingTrend } from "./AdvertisingReport";
export function MarketingCampaigns() {
  const scope = useMarketingScope();
  const details = useRef<HTMLElement>(null);
  const [graphScope, setGraphScope] = useState("selected");
  const pendingSelection = useRef<string | null>(null);
  const query = marketingListRequest(scope);
  const resource = useApiResource(
    scope.store ? `campaigns:${scope.store.id}:${unifiedListKey(query)}` : null,
    () => getUnifiedPaidEntities(scope.store!.id, "campaigns", query),
  );
  const items = resource.data?.items ?? [];
  const selected =
    items.find((i) => i.entity.id === scope.params.get("campaignId")) ??
    items[0];
  useEffect(() => {
    if (!selected || pendingSelection.current !== selected.entity.id) return;
    pendingSelection.current = null;
    details.current?.focus({ preventScroll: true });
    details.current?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [selected]);
  if (!scope.store) return null;
  return (
    <div className="feature-page merchant-page workspace-page">
      <MarketingHeader
        scope={scope}
        title="Campaigns"
        description="Campaign performance, ad groups and ads together."
        refresh={resource.reload}
        busy={resource.loading}
      />
      <ReportPanel title="Campaigns">
        <p className="campaign-table-hint">
          Select a campaign to update its performance, ad groups and ads below.
        </p>
        <MarketingSearch scope={scope} placeholder="Search campaigns" />
        <MarketingState resource={resource} title="Campaigns" />
        <EntityTable
          items={items}
          selected={selected?.entity.id}
          onSelect={(id) => {
            pendingSelection.current = id;
            if (selected?.entity.id === id) {
              details.current?.scrollIntoView({
                block: "start",
                behavior: "smooth",
              });
              pendingSelection.current = null;
            } else scope.update({ campaignId: id, groupId: undefined });
          }}
        />
        {resource.data ? (
          <MarketingPagination data={resource.data.pagination} scope={scope} />
        ) : null}
      </ReportPanel>
      {selected ? (
        <section
          id="campaign-hierarchy"
          ref={details}
          className="campaign-detail-context"
          tabIndex={-1}
          aria-label={`Campaign details: ${selected.entity.name}`}
        >
          <header className="campaign-selection-heading">
            <div>
              <span>Selected campaign</span>
              <h2>{selected.entity.name}</h2>
              <p>
                Campaign totals, ad groups and ads below. The graph can also
                show all campaigns.
              </p>
            </div>
            <span
              className="recommendation-status"
              data-tone="info"
              role="status"
            >
              Showing {selected.entity.name}
            </span>
          </header>
          <MetricStrip
            items={[
              { label: "Campaign spend", value: spend(selected) },
              {
                label: "Channel-reported sales",
                value:
                  selected.currency &&
                  selected.current.providerConversionValue != null
                    ? formatMoney(
                        selected.current.providerConversionValue,
                        selected.currency,
                      )
                    : "—",
                tone: "info",
              },
              {
                label: "Reported ROAS",
                value: formatRatio(selected.current.providerRoas),
                tone: "warning",
              },
              {
                label: "Reported conversions",
                value: number(selected.current.providerConversions),
              },
            ]}
          />
          <AdvertisingTrend
            scope={scope}
            campaignId={graphScope === "all" ? undefined : selected.entity.id}
            campaignName={
              graphScope === "all" ? "All campaigns" : selected.entity.name
            }
            currency={
              graphScope === "all" ? scope.request.currency : selected.currency
            }
            action={
              <label className="campaign-chart-filter">
                Graph campaigns
                <select
                  aria-label="Graph campaigns"
                  value={graphScope}
                  onChange={(event) => setGraphScope(event.target.value)}
                >
                  <option value="all">All campaigns</option>
                  <option value="selected">{selected.entity.name}</option>
                </select>
              </label>
            }
          />
          <CampaignStructure scope={scope} campaign={selected} />
        </section>
      ) : null}
    </div>
  );
}
function CampaignStructure({
  scope,
  campaign,
}: {
  scope: MarketingScope;
  campaign: UnifiedPaidEntityItem;
}) {
  const page = Math.max(1, Number(scope.params.get("groupPage")) || 1);
  const query = {
    ...scope.request,
    campaignId: campaign.entity.id,
    page,
    limit: 10,
  };
  const groups = useApiResource(
    `groups:${scope.store!.id}:${unifiedListKey(query)}`,
    () => getUnifiedPaidEntities(scope.store!.id, "groups", query),
  );
  const selected =
    groups.data?.items.find(
      (i) => i.entity.id === scope.params.get("groupId"),
    ) ?? groups.data?.items[0];
  const adPage = Math.max(1, Number(scope.params.get("adPage")) || 1);
  const adsQuery = {
    ...scope.request,
    campaignId: campaign.entity.id,
    groupId: selected?.entity.id,
    page: adPage,
    limit: 10,
  };
  const ads = useApiResource(
    selected
      ? `campaign-ads:${scope.store!.id}:${unifiedListKey(adsQuery)}`
      : null,
    () => getUnifiedPaidEntities(scope.store!.id, "ads", adsQuery),
  );
  return (
    <ReportGrid>
      <ReportPanel title={`Ad groups · ${campaign.entity.name}`}>
        <MarketingState resource={groups} title="Ad groups" />
        <EntityTable
          items={groups.data?.items ?? []}
          selected={selected?.entity.id}
          onSelect={(id) => scope.update({ groupId: id, adPage: undefined })}
        />
        {groups.data ? (
          <PaginationControls
            page={page}
            pages={groups.data.pagination.totalPages}
            total={groups.data.pagination.total}
            onChange={(p) => scope.update({ groupPage: String(p) })}
          />
        ) : null}
      </ReportPanel>
      <ReportPanel title={`Ads${selected ? ` · ${selected.entity.name}` : ""}`}>
        <MarketingState resource={ads} title="Ads" />
        <div className="report-table-wrap">
          <table className="report-table">
            <thead>
              <tr>
                <th>Ad</th>
                <th>Spend</th>
                <th>Clicks</th>
                <th>Conversions</th>
                <th>ROAS</th>
              </tr>
            </thead>
            <tbody>
              {ads.data?.items.map((ad) => (
                <tr key={ad.entity.id}>
                  <td>
                    <Link
                      className="ad-identity"
                      aria-label={ad.entity.name}
                      href={scope.href(`/app/ads/ads/${ad.entity.id}`)}
                    >
                      <MarketingAdMedia item={ad} compact />
                      <span>{ad.entity.name}</span>
                    </Link>
                  </td>
                  <td>{spend(ad)}</td>
                  <td>{number(ad.current.clicks)}</td>
                  <td>{number(ad.current.providerConversions)}</td>
                  <td>{formatRatio(ad.current.providerRoas)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {ads.data ? (
          <PaginationControls
            page={adPage}
            pages={ads.data.pagination.totalPages}
            total={ads.data.pagination.total}
            onChange={(p) => scope.update({ adPage: String(p) })}
          />
        ) : null}
      </ReportPanel>
    </ReportGrid>
  );
}
export function EntityTable({
  items,
  selected,
  onSelect,
}: {
  items: UnifiedPaidEntityItem[];
  selected?: string;
  onSelect(id: string): void;
}) {
  return (
    <div className="report-table-wrap">
      <table className="report-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Status</th>
            <th>Spend</th>
            <th>Clicks</th>
            <th>Conversions</th>
            <th>ROAS</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.entity.id} aria-selected={selected === i.entity.id}>
              <td>
                <button
                  className="report-row-button"
                  type="button"
                  aria-pressed={selected === i.entity.id}
                  aria-controls="campaign-hierarchy"
                  onClick={() => onSelect(i.entity.id)}
                >
                  {i.entity.name}
                </button>
                {selected === i.entity.id ? (
                  <span className="campaign-selected-label">Selected</span>
                ) : null}
              </td>
              <td>
                <StatusBadge
                  status={
                    i.entity.effectiveStatus ?? i.entity.status ?? "UNKNOWN"
                  }
                />
              </td>
              <td>{spend(i)}</td>
              <td>{number(i.current.clicks)}</td>
              <td>{number(i.current.providerConversions)}</td>
              <td>{formatRatio(i.current.providerRoas)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!items.length ? (
        <p className="report-empty">No results in this selection.</p>
      ) : null}
    </div>
  );
}
export function EntityDetails({ item }: { item: UnifiedPaidEntityItem }) {
  return (
    <dl className="report-facts">
      <div>
        <dt>Impressions</dt>
        <dd>{number(item.current.impressions)}</dd>
      </div>
      <div>
        <dt>Clicks</dt>
        <dd>{number(item.current.clicks)}</dd>
      </div>
      <div>
        <dt>Click-through rate</dt>
        <dd>
          {item.current.ctr == null
            ? "—"
            : `${(item.current.ctr * 100).toFixed(2)}%`}
        </dd>
      </div>
      <div>
        <dt>Cost per click</dt>
        <dd>
          {item.currency && item.current.cpc != null
            ? formatMoney(item.current.cpc, item.currency)
            : "—"}
        </dd>
      </div>
      <div>
        <dt>Cost per thousand impressions</dt>
        <dd>
          {item.currency && item.current.cpm != null
            ? formatMoney(item.current.cpm, item.currency)
            : "—"}
        </dd>
      </div>
    </dl>
  );
}
export function spend(item: UnifiedPaidEntityItem) {
  return item.currency && item.current.spend != null
    ? formatMoney(item.current.spend, item.currency)
    : "—";
}
function number(value: number | null) {
  return value == null ? "—" : formatNumber(value);
}
