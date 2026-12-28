"use client";

import { useEffect, useState } from "react";
import "./ad-manager.css";
import { Badge, BarList, Button, Card, ChannelChip, DataTable, EmptyState, type Column, LoadingState } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { getAdsList, getAdsRegions, type AdsEntityItem, type AdsEntityList, type AdsRegion, type AdsRegions, type ProviderFilter } from "../ads-read.api";
import { breakEvenView } from "../ads-detail.model";
import { count, describeDelivery, groupKindOf, money, orUnknown, percent, ratio } from "../ads-read.model";

const CHANNEL_KEY = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;

/* Campaign and ad lists. Numbers are what the platform reports, so they say so. */
export function LiveAdsList({ storeId, kind, currency, campaignId, groupId, onOpen, selectedId, title: titleOverride, compact }: { storeId: string; kind: "campaigns" | "groups" | "ads"; currency: string; /** Only this campaign's rows. */ campaignId?: string; /** Only this ad group's rows. */ groupId?: string; /** Makes each name a button that opens the row. */ onOpen?: (item: AdsEntityItem) => void; selectedId?: string | null; title?: string; /** No channel filter or search: the rows are already narrowed. */ compact?: boolean }) {
  const { filters } = useSharedFilters();
  const [provider, setProvider] = useState<ProviderFilter>("ALL");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdsEntityList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const noun = kind === "campaigns" ? "campaign" : kind === "groups" ? "ad group" : "ad";
  const title = titleOverride ?? (kind === "campaigns" ? "Campaigns" : kind === "groups" ? "Ad groups and asset groups" : "All ads");

  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getAdsList(storeId, kind, { from: filters.from, to: filters.to, provider, search: query, page, limit: 25, campaignId, groupId })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : `Could not load ${kind}.`); });
    return () => { cancelled = true; };
  }, [storeId, kind, filters.from, filters.to, provider, query, page, campaignId, groupId, attempt]);

  const columns: Column<AdsEntityItem>[] = [
    { key: "n", header: kind === "campaigns" ? "Campaign" : kind === "groups" ? "Group" : "Ad", render: (i) => <span className="mx-pcell-text"><span className="mx-pcell-title">{onOpen ? <button type="button" className="mx-link-button" aria-pressed={selectedId === i.entity.id} aria-label={`Open ${i.entity.name}`} onClick={() => onOpen(i)} data-testid={`open-${i.entity.id}`}>{i.entity.name}</button> : i.entity.name}</span>{kind !== "campaigns" && i.entity.campaign ? <span className="mx-pcell-sub">{i.entity.campaign.name}</span> : null}</span> },
    ...(kind === "groups" ? [{ key: "k", header: "Kind", render: (i: AdsEntityItem) => { const g = groupKindOf(i.entity.metadata); return g ? <span data-testid={`group-kind-${i.entity.id}`}>{g.label}{g.perAd ? "" : <span className="mx-note"> · no per-ad level</span>}</span> : "Unknown"; } }] : []),
    { key: "c", header: "Channel", render: (i) => <ChannelChip channel={CHANNEL_KEY[i.channel.provider]}>{i.channel.displayLabel}</ChannelChip> },
    { key: "s", header: "Status", render: (i) => (i.entity.effectiveStatus ?? i.entity.status ? <Badge tone="neutral">{(i.entity.effectiveStatus ?? i.entity.status ?? "").toLowerCase()}</Badge> : "Unknown") },
    { key: "sp", header: "Spend", align: "end", render: (i) => orUnknown(i.current.spend, (n) => money(n, i.currency ?? currency)) },
    { key: "cl", header: "Clicks", align: "end", render: (i) => orUnknown(i.current.clicks, count) },
    { key: "pp", header: "Platform purchases", align: "end", render: (i) => orUnknown(i.current.providerConversions, count) },
    { key: "pr", header: "Platform ROAS", align: "end", render: (i) => orUnknown(i.current.providerRoas, ratio) },
    // Metrico's own ROAS beside the platform's, and whether it clears break-even. Only when the server sends break-even.
    ...(data?.items.some((i) => i.breakEven !== undefined) ? [
      { key: "mr", header: "Metrico ROAS", align: "end" as const, render: (i: AdsEntityItem) => { const v = breakEvenView(i.breakEven); return v?.metrico.known ? <span data-testid={`metrico-roas-${i.entity.id}`}>{v.metrico.text}</span> : <span className="mx-unknown" data-value-state="unknown">Unknown</span>; } },
      { key: "be", header: "Break-even", render: (i: AdsEntityItem) => { const v = breakEvenView(i.breakEven); if (!v) return <span className="mx-unknown" data-value-state="unknown">Unknown</span>; return <span data-testid={`break-even-${i.entity.id}`} data-verdict={v.verdict}><Badge tone={v.verdict === "above" ? "success" : v.verdict === "unknown" ? "neutral" : "danger"}>{v.verdict === "above" ? "Above" : v.verdict === "below" ? "Below" : v.verdict === "never" ? "Cannot" : "Unknown"}</Badge>{v.breakEvenRoas.known ? <span className="mx-note"> needs {v.breakEvenRoas.text}</span> : null}</span>; } },
    ] : []),
  ];

  return (
    <Card
      title={title}
      actions={compact ? undefined : (
        <div className="mx-row">
          <label className="mx-filter-field"><span>Channel</span>
            <select aria-label={`${kind} channel`} value={provider} onChange={(e) => { setProvider(e.target.value as ProviderFilter); setPage(1); }}>
              <option value="ALL">All channels</option><option value="META">Meta</option><option value="TIKTOK">TikTok</option><option value="GOOGLE_ADS">Google Ads</option>
            </select>
          </label>
          <form className="mx-filter-field" onSubmit={(e) => { e.preventDefault(); setQuery(search); setPage(1); }}>
            <span>Search</span><input aria-label={`Search ${kind}`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${kind}`} />
          </form>
        </div>
      )}
      padded={false}
    >
      <div data-testid={`ads-list-${kind}`} data-scope={campaignId ? "campaign" : groupId ? "group" : "all"}>
        {error ? <EmptyState title={`Could not load ${kind}`} description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !data ? <LoadingState /> : (
          <>
            <DataTable caption={kind === "campaigns" ? "Campaigns" : kind === "groups" ? "Ad groups" : "Ads"} rows={data.items} rowKey={(i) => i.entity.id} columns={columns} empty={<EmptyState title={`No ${kind} found`} description={query ? "Try a different search." : `No ${noun} has spend in this period.`} />} />
            {kind === "groups" ? <p className="mx-note mx-cohort-note" style={{ margin: 0 }} data-testid="groups-asset-note">Google Performance Max reports at asset-group level, not per ad, so an asset group has no ads of its own.</p> : null}
            <p className="mx-note mx-cohort-note" style={{ margin: 0 }}>Purchases and ROAS here are reported by the ad platform. They are not Shopify orders or revenue and can overlap across platforms.</p>
            {data.pagination.totalPages > 1 ? (
              <div className="mx-row mx-pager" role="navigation" aria-label={`${kind} pages`}>
                <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <span className="mx-note">Page {data.pagination.page} of {data.pagination.totalPages}</span>
                <Button disabled={page >= data.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </Card>
  );
}

/** The rate, with the counts behind it as its title. Too few shipments for a rate: the counts themselves. */
const deliveryCell = (r: AdsRegion) => {
  const d = describeDelivery(r), id = `delivery-${r.regionKey ?? "unknown"}`;
  if (d.kind === "needs-courier") return <span className="mx-connect-courier" data-value-state="connect-courier">{d.text}</span>;
  return d.kind === "rates" ? <span data-testid={id}>{rateCell(r, "deliveryRate")} <small className="mx-note" style={{ display: "block" }}>{d.failed} failed, {count(d.finished)} finished</small></span> : <span className="mx-note" data-testid={id}>{d.text}</span>;
};
const rateCell = (r: AdsRegion, key: "deliveryRate" | "returnRate") => {
  const rate = r.delivery.state === "NEEDS_COURIER" ? null : r.delivery[key];
  return rate === null ? <span className="mx-unknown" data-value-state="unknown" title={r.delivery.state === "NEEDS_COURIER" ? r.delivery.message : "Too few finished shipments for a rate."}>Unknown</span> : percent(rate);
};

/* Orders and order value by region. Ad spend by region is Unknown: no platform gives a region breakdown yet. */
export function LiveAdsRegions({ storeId }: { storeId: string }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<AdsRegions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getAdsRegions(storeId, { from: filters.from, to: filters.to })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load regions."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, attempt]);

  if (error) return <EmptyState title="Could not load regions" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!data) return <LoadingState />;
  const cur = data.currency;
  const rows: AdsRegion[] = [...data.regions, ...(data.unknownRegion.orders > 0 ? [data.unknownRegion] : [])];
  const columns: Column<AdsRegion>[] = [
    { key: "r", header: "Region", render: (r) => (r.regionKey === null ? <span data-testid="region-unknown">{r.name}</span> : <span>{r.name}{r.nameAr ? <>{" "}<span className="mx-note" lang="ar" dir="rtl">{r.nameAr}</span></> : null}</span>) },
    { key: "o", header: "Orders", align: "end", render: (r) => count(r.orders) },
    { key: "v", header: "Order value", align: "end", render: (r) => money(r.orderValue, cur) },
    { key: "s", header: "Ad spend", align: "end", render: () => <span className="mx-unknown" data-value-state="unknown" title={data.spend.reason}>Unknown</span> },
    // The sample page's two rate columns. Metrico reads returns from the courier, not refusals at the door, so the second one says what it is.
    { key: "d", header: "Delivery rate", align: "end", render: deliveryCell },
    { key: "rt", header: "Return rate", align: "end", render: (r) => rateCell(r, "returnRate") },
  ];
  return (
    <div className="mx-stack" data-testid="ads-regions-live">
      {rows.some((r) => r.orders > 0) ? (
        <Card title="Order value by region" money>
          <BarList ariaLabel="Order value by region" items={rows.filter((r) => r.orders > 0).slice(0, 10).map((r) => ({ key: r.regionKey ?? "unknown", label: r.name, value: r.orderValue, display: money(r.orderValue, cur), sub: `${count(r.orders)} orders`, color: "var(--mx-chart-1)" }))} />
        </Card>
      ) : null}
      <Card title="By governorate" padded={false}>
        <DataTable caption="Orders by region" rows={rows} rowKey={(r) => r.regionKey ?? "unknown"} columns={columns} empty={<EmptyState title="No orders with a region in this period" />} />
      </Card>
      <details className="mx-adm-about"><summary>About these numbers</summary><div className="mx-stack">
      <p className="mx-note" style={{ margin: 0 }}>Order value is {data.courier.connected ? "courier-confirmed where a shipment is linked" : "assumed at order creation until a courier is connected"}.</p>
      <p className="mx-note" data-testid="regions-spend-note" style={{ margin: 0 }}>{data.spend.reason}</p>
      {data.notes.length ? <ul className="mx-plain">{data.notes.map((n) => <li key={n} className="mx-note">{n}</li>)}</ul> : null}
      </div></details>
    </div>
  );
}
