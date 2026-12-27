"use client";

import { useEffect, useState } from "react";
import { Button, EmptyState, LoadingState } from "@/shared/design-system";
import type { Metric } from "@/shared/design-system/kit";
import { PreviousPeriodOnly } from "@/shared/filters/Comparison";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import type { FunnelBoard } from "@/modules/demo-data/types";
import { getDeliveryOverview, type DeliveryOverview } from "@/modules/orders/delivery.api";
import { getFunnel, type Funnel } from "../storefront.api";
import { getFunnelLeaks, type ChannelRow, type FunnelLeaks } from "../funnel-leaks.api";
import { FunnelBoardView } from "./FunnelBoard";
import { LiveLostCard } from "./LiveLostCard";

/* The storefront funnel board on real data: the same board the sample data builds, put together from the funnel, where-orders-are-lost and delivery reads.
   A figure the server does not send is Unknown, never 0, and a change is only drawn where the server sent the earlier value. */

const metric = (value: number | null, previous: number | null = null, goodWhen: Metric["goodWhen"] = "up", sources: string[] = ["SHOPIFY"]): Metric => ({
  value, knownValue: value, state: value === null ? "UNKNOWN" : "MEASURED", previous, change: null, goodWhen, series: null, share: null, sources, coverage: null,
});
const pct = (fraction: number | null | undefined) => (fraction === null || fraction === undefined ? null : Math.round(fraction * 1000) / 10);

function channelRow(c: ChannelRow, key: string): FunnelBoard["channels"][number] & { sources: FunnelBoard["channels"][number]["sources"] } {
  const tooFew = c.addToCart.count === null && c.checkout.count === null && c.ordered.count === null;
  return {
    key, label: c.label, sessions: c.sessions, cart: pct(c.addToCart.shareOfVisits), checkout: pct(c.checkout.shareOfVisits), ordered: pct(c.ordered.shareOfVisits), tooFew,
    sources: (c.sources ?? []).map((s) => ({ key: `${key}/${s.label}`, label: s.label, sessions: s.sessions, cart: pct(s.addToCart.shareOfVisits), checkout: pct(s.checkout.shareOfVisits), ordered: pct(s.ordered.shareOfVisits), tooFew: s.addToCart.count === null && s.checkout.count === null && s.ordered.count === null })),
  };
}

export function buildLiveFunnelBoard(f: Funnel, leaks: FunnelLeaks | null, delivery: DeliveryOverview | null): FunnelBoard {
  const t = f.totals, prev = t.previous ?? null;
  const out = delivery?.courierMode === "bosta" ? delivery.courier.outcomes : null;
  const outcomeRows = out ? [
    { key: "delivered", label: "Delivered", value: out.funnel.DELIVERED },
    { key: "returned", label: "Returned", value: out.funnel.RETURNED + out.funnel.FAILED },
    { key: "on-the-way", label: "On the way", value: out.funnel.IN_PROGRESS },
  ] : [];
  const outcomeTotal = outcomeRows.reduce((s, o) => s + o.value, 0);
  const v = f.visits;
  return {
    visitToOrder: metric(pct(t.rates.sessionToPurchase), pct(prev?.rates.sessionToPurchase)),
    steps: [
      { key: "visits", label: "Visits", count: metric(t.sessions, prev?.sessions ?? null), rate: null },
      { key: "cart", label: "Added to cart", count: metric(t.addToCartSessions), rate: null },
      { key: "checkout", label: "Reached checkout", count: metric(t.checkoutStartedSessions), rate: metric(pct(t.rates.cartToCheckout), pct(prev?.rates.cartToCheckout)) },
      { key: "ordered", label: "Ordered", count: metric(t.purchaseSessions, prev?.purchaseSessions ?? null), rate: metric(pct(t.rates.checkoutToPurchase), pct(prev?.rates.checkoutToPurchase)) },
    ],
    unfinished: { count: metric(leaks?.unfinishedCheckouts.count ?? null, leaks?.unfinishedCheckouts.previousCount ?? null, "down"), value: metric(leaks?.unfinishedCheckouts.estimatedRevenue ?? null, null, "down") },
    afterOrder: out ? {
      created: metric(out.orders, null, "up", ["BOSTA"]),
      outcomes: outcomeRows.map((o) => ({ ...o, share: outcomeTotal > 0 ? Math.round((o.value / outcomeTotal) * 1000) / 10 : 0 })),
      returnRate: metric(pct(out.returnToOriginRate.value), null, "down", ["BOSTA"]),
    } : null,
    lost: [], // Shown by LiveLostCard, with the rates behind each loss.
    cancelled: null,
    channelShareOf: "visits",
    channels: (leaks?.channels ?? []).map((c, i) => channelRow(c, `${i}-${c.label}`)),
    visits: {
      sessions: metric(v?.sessions ?? t.sessions, v?.previous?.sessions ?? prev?.sessions ?? null),
      onePageShare: metric(pct(v?.onePageShare), pct(v?.previous?.onePageShare), "down"),
      minutesPerVisit: metric(v?.avgMinutesPerVisit ?? null, v?.previous?.avgMinutesPerVisit ?? null),
      pagesPerVisit: metric(v?.avgPagesPerVisit ?? null, v?.previous?.avgPagesPerVisit ?? null),
    },
    campaigns: f.utmCampaigns ? {
      taggedVisits: f.utmCampaigns.taggedSessions, totalVisits: f.utmCampaigns.totalSessions, campaigns: f.utmCampaigns.campaigns,
      items: f.utmCampaigns.items.map((c) => ({ campaign: c.campaign, source: c.source, medium: c.medium, visits: c.sessions, carts: c.addToCartSessions, orders: c.purchaseSessions })),
    } : null,
  };
}

export function LiveFunnelBoard({ storeId, link }: { storeId: string; link: (href: string) => string }) {
  const { filters } = useSharedFilters();
  const [read, setRead] = useState<{ board: FunnelBoard; leaks: FunnelLeaks | null; leaksError: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setRead(null); setError(null);
    const q = { from: filters.from, to: filters.to };
    // Where orders are lost can fail on its own: the funnel still shows, and that card says so.
    const lost = getFunnelLeaks(storeId, q).then((leaks) => ({ leaks, leaksError: null }), (e: unknown) => ({ leaks: null, leaksError: e instanceof Error ? e.message : "Could not load." }));
    Promise.all([getFunnel(storeId, q), lost, getDeliveryOverview(storeId, q).catch(() => null)])
      .then(([f, l, d]) => { if (!cancelled) setRead({ board: buildLiveFunnelBoard(f, l.leaks, d), ...l }); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the funnel summary."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, n]);
  if (error) return <EmptyState title="Could not load the funnel summary" description={error} action={<Button onClick={() => setN((v) => v + 1)}>Reload the summary</Button>} />;
  if (!read) return <LoadingState lines={2} compact />;
  return <PreviousPeriodOnly><FunnelBoardView board={read.board} link={link} lostCard={<LiveLostCard storeId={storeId} leaks={read.leaks} error={read.leaksError} onRetry={() => setN((v) => v + 1)} />} /></PreviousPeriodOnly>;
}
