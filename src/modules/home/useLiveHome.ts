"use client";

import { useEffect, useState } from "react";
import type { Metric } from "@/shared/design-system/kit";
import type { HomeChannels, TrackingDetail } from "@/modules/demo-data/types";
import { getAttribution, getFunnel } from "@/modules/tracking/storefront.api";
import { getOverview, getTopSkus, type Overview, type TopSku } from "./overview.api";
import { unavailableMetric } from "./home-metrics";

/* What real data adds to the Home layout (AHM-316): money at risk from returns, cash still to collect, orders by channel, top products, returns by city and the store funnel.
   Each part is its own read and can fail on its own. `undefined` is still loading, `null` could not be read. Nothing is worked out here. */
export type LiveHome = {
  overview: Overview | null | undefined; topProducts: TopSku[] | null | undefined;
  funnel: Pick<TrackingDetail["funnel"]["total"], "sessions" | "addToCart" | "checkout" | "purchases"> | null | undefined;
  channels: (HomeChannels & { /** Net sales per channel, in the store's currency. */ sales: { key: string; label: string; amount: number }[] }) | null | undefined;
};
const LOADING: LiveHome = { overview: undefined, topProducts: undefined, funnel: undefined, channels: undefined };

export function useLiveHome(storeId: string | null, from: string, to: string): LiveHome {
  const [state, setState] = useState<LiveHome>(LOADING);
  useEffect(() => {
    if (!storeId) return;
    let cancelled = false;
    setState(LOADING);
    const range = { from, to };
    const put = (part: Partial<LiveHome>) => { if (!cancelled) setState((s) => ({ ...s, ...part })); };
    getOverview(storeId, range).then((overview) => put({ overview }), () => put({ overview: null }));
    getTopSkus(storeId, range).then((t) => put({ topProducts: t.items }), () => put({ topProducts: null }));
    getFunnel(storeId, range).then((f) => put({ funnel: { sessions: f.totals.sessions, addToCart: f.totals.addToCartSessions, checkout: f.totals.checkoutStartedSessions, purchases: f.totals.purchaseSessions } }), () => put({ funnel: null }));
    getAttribution(storeId, range).then((a) => {
      const { sources, states } = a.firstParty;
      put({ channels: {
        items: sources.map((s) => ({ key: s.key, label: s.label, orders: s.orders, share: s.share === null ? null : Math.round(s.share * 1000) / 10 })),
        notAttributed: states.noTouches + states.noEvidence,
        sales: sources.map((s) => ({ key: s.key, label: s.label, amount: s.revenue })),
      } });
    }).catch(() => put({ channels: null }));
    return () => { cancelled = true; };
  }, [storeId, from, to]);
  return state;
}

/** Money at risk from returns as a hero number: the server's total and its days. It sends no earlier period, so there is no change to show. */
export function rtoMetric(overview: Overview | null | undefined): Metric {
  const rto = overview?.kpiSeries.rtoExposure;
  // A total that is not known can still have days that are: they are drawn, and marked as not complete.
  if (!rto || rto.total === null) return { ...unavailableMetric("down"), series: rto?.daily?.length ? { current: rto.daily.map((d) => ({ ...d, incomplete: true })), previous: [] } : null };
  return { ...unavailableMetric("down"), value: rto.total, knownValue: rto.total, state: "MEASURED", sources: ["BOSTA"], series: rto.daily.length ? { current: rto.daily, previous: rto.daily.map((d) => ({ date: d.date, value: null })) } : null };
}
