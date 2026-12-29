"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, ChannelChip, DataTable, Drawer, EmptyState, type Column, LoadingState, UnknownValue } from "@/shared/design-system";
import { getUnifiedPaidEntities } from "@/modules/analytics/analytics.api";
import type { UnifiedPaidEntityItem } from "@/modules/analytics/unified-analytics.types";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import type { AdsEntityItem } from "../ads-read.api";
import { count, money, orUnknown, ratio } from "../ads-read.model";
import { AdEntityPanel } from "./AdEntityPanel";
import type { ChartScope } from "./AdPerformanceChart";
import { LiveAdsList } from "./LiveAdsData";
import { ProOnly } from "@/modules/billing/components/ProOnly";

const CHANNEL_KEY = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;
const LABEL = { META: "Meta", TIKTOK: "TikTok", GOOGLE_ADS: "Google Ads" } as const;
/** The unified lists carry the account, from which the channel follows. */
const withChannel = (i: UnifiedPaidEntityItem): AdsEntityItem => ({ ...i, channel: { provider: i.entity.account.provider, label: LABEL[i.entity.account.provider], displayLabel: LABEL[i.entity.account.provider], beta: i.entity.account.provider === "GOOGLE_ADS" } });

/** The scope the daily endpoint can filter on. A creative has none, so it gets no chart. */
export function chartScopeOf(item: AdsEntityItem): ChartScope | null {
  const provider = item.channel.provider;
  switch (item.entity.kind) {
    case "CAMPAIGN": return { provider, campaignId: item.entity.id };
    case "GROUP": return { provider, groupId: item.entity.id };
    case "AD": return { provider, adId: item.entity.id };
    default: return null;
  }
}

/* A campaign is selected from the list and everything below it narrows to that campaign: its ad groups, its ads and its creatives. Pick an ad group and the ads and
   creatives narrow again. An ad or creative opens in a side panel with every figure the platform reported and a daily chart (not for a creative yet). */
export function CampaignExplorer({ storeId, currency }: { storeId: string; currency: string }) {
  const [campaign, setCampaign] = useState<AdsEntityItem | null>(null);
  const [group, setGroup] = useState<AdsEntityItem | null>(null);
  const [open, setOpen] = useState<AdsEntityItem | null>(null);
  return (
    <div className="mx-stack" data-testid="campaign-explorer">
      <LiveAdsList storeId={storeId} kind="campaigns" currency={currency} onOpen={(i) => { setCampaign(i); setGroup(null); }} selectedId={campaign?.entity.id} />
      {campaign ? (
        <div className="mx-stack" data-testid="selected-campaign" data-campaign={campaign.entity.id}>
          <Card title={<span className="mx-row">Campaign: {campaign.entity.name}</span>} actions={<Button variant="ghost" onClick={() => { setCampaign(null); setGroup(null); }}>Clear selection</Button>}>
            <AdEntityPanel key={campaign.entity.id} storeId={storeId} item={campaign} currency={currency} chart={chartScopeOf(campaign)} />
          </Card>
          <LiveAdsList storeId={storeId} kind="groups" currency={currency} campaignId={campaign.entity.id} compact title="Ad groups in this campaign" onOpen={(i) => setGroup(i)} selectedId={group?.entity.id} />
          {group ? (
            <Card title={`Ad group: ${group.entity.name}`} actions={<Button variant="ghost" onClick={() => setGroup(null)}>Show every ad group</Button>}>
              <div data-testid="selected-group" data-group={group.entity.id}><AdEntityPanel key={group.entity.id} storeId={storeId} item={group} currency={currency} chart={chartScopeOf(group)} /></div>
            </Card>
          ) : null}
          <ProOnly what="The ads and creatives in a campaign">
          <LiveAdsList key={`ads-${group?.entity.id ?? "all"}`} storeId={storeId} kind="ads" currency={currency} campaignId={campaign.entity.id} groupId={group?.entity.id} compact title={group ? "Ads in this ad group" : "Ads in this campaign"} onOpen={setOpen} />
          <CampaignCreatives storeId={storeId} currency={currency} campaignId={campaign.entity.id} groupId={group?.entity.id} onOpen={setOpen} />
          </ProOnly>
        </div>
      ) : <p className="mx-note" style={{ margin: 0 }} data-testid="select-a-campaign">Select a campaign to see its ad groups, ads and creatives, and every figure the platform reported for it.</p>}
      <Drawer open={open !== null} onClose={() => setOpen(null)} title={open?.entity.name ?? "Details"}>
        {open ? <AdEntityPanel key={open.entity.id} storeId={storeId} item={open} currency={currency} chart={chartScopeOf(open)} /> : null}
      </Drawer>
    </div>
  );
}

function CampaignCreatives({ storeId, currency, campaignId, groupId, onOpen }: { storeId: string; currency: string; campaignId: string; groupId?: string; onOpen: (i: AdsEntityItem) => void }) {
  const { filters } = useSharedFilters();
  const [items, setItems] = useState<AdsEntityItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setItems(null); setError(null);
    Promise.resolve().then(() => getUnifiedPaidEntities(storeId, "creatives", { from: filters.from, to: filters.to, campaignId, groupId, limit: 25 }))
      .then((r) => { if (!cancelled) setItems(r.items.map(withChannel)); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load creatives."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, campaignId, groupId, attempt]);
  const columns: Column<AdsEntityItem>[] = [
    { key: "n", header: "Creative", render: (i) => <button type="button" className="mx-link-button" aria-label={`Open ${i.entity.name}`} onClick={() => onOpen(i)} data-testid={`open-${i.entity.id}`}>{i.entity.name}</button> },
    { key: "c", header: "Channel", render: (i) => <ChannelChip channel={CHANNEL_KEY[i.channel.provider]}>{i.channel.displayLabel}</ChannelChip> },
    { key: "s", header: "Status", render: (i) => ((i.entity.effectiveStatus ?? i.entity.status) ? <Badge tone="neutral">{(i.entity.effectiveStatus ?? i.entity.status ?? "").toLowerCase()}</Badge> : <UnknownValue />) },
    { key: "sp", header: "Spend", align: "end", render: (i) => orUnknown(i.current.spend, (n) => money(n, i.currency ?? currency)) },
    { key: "cl", header: "Clicks", align: "end", render: (i) => orUnknown(i.current.clicks, count) },
    { key: "pp", header: "Platform purchases", align: "end", render: (i) => orUnknown(i.current.providerConversions, count) },
    { key: "pr", header: "Platform ROAS", align: "end", render: (i) => orUnknown(i.current.providerRoas, ratio) },
  ];
  return (
    <Card title={groupId ? "Creatives in this ad group" : "Creatives in this campaign"} padded={false}>
      <div data-testid="campaign-creatives">
        {error ? <EmptyState title="Could not load creatives" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} /> : !items ? <LoadingState /> : (
          <DataTable caption="Creatives" rows={items} rowKey={(i) => i.entity.id} columns={columns} empty={<EmptyState title="No creatives found" description="The platform reported no creatives for this selection in the date range." />} />
        )}
      </div>
    </Card>
  );
}

/** A list of ad groups or ads whose rows open in the side panel with every figure and a daily chart. */
export function OpenableAdsList({ storeId, kind, currency }: { storeId: string; kind: "groups" | "ads"; currency: string }) {
  const [open, setOpen] = useState<AdsEntityItem | null>(null);
  return (
    <>
      <LiveAdsList storeId={storeId} kind={kind} currency={currency} onOpen={setOpen} selectedId={open?.entity.id} />
      <Drawer open={open !== null} onClose={() => setOpen(null)} title={open?.entity.name ?? "Details"}>
        {open ? <AdEntityPanel key={open.entity.id} storeId={storeId} item={open} currency={currency} chart={chartScopeOf(open)} /> : null}
      </Drawer>
    </>
  );
}
