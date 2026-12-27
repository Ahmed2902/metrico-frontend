/* Per-area data source. Flipping one entry from "demo" to "live" moves that area to the real
   API client and leaves every other area on demo data (AHM-154, criterion 4). */
import { createDemoClient } from "./client";
import { getCostPerOrder } from "@/modules/business-performance/cost-per-order.api";
import { adFreshness } from "@/modules/business-performance/ad-freshness.model";
import { getMoneyStatement } from "@/modules/business-performance/money-statement.api";
import { moneyDataFromResponse, moneyRowsFromResponse, comparedOf, whyOf } from "./live-money";
import { getDeliveryOverview } from "@/modules/orders/delivery.api";
import { getFindingsFeed, getTopRecommendations, type FindingItem } from "@/modules/advisor/advisor-feed.api";
import { getAdsOverview } from "@/modules/ads/ads-read.api";
import { getOverviewAnalytics } from "@/modules/analytics/analytics.api";
import { getAttribution } from "@/modules/tracking/storefront.api";
import { compareQuery } from "@/shared/filters/compare";
import { homeMetricsFromApi, withoutPrevious } from "@/modules/home/home-metrics";
import { getSyncHealth } from "@/modules/business-performance/business-performance.api";
import { adsOf, dailyOf, deliveryOf, findingOf, isTrackingFinding, lineNum } from "./live-home";
import type { AreaKey, DemoClient, Scenario } from "./types";

export type DataSource = "demo" | "live";

export const AREA_SOURCES: Record<AreaKey, DataSource> = {
  home: "demo", advisor: "demo", ads: "demo", tracking: "demo", products: "demo", customers: "demo",
  money: "demo", orders: "demo", reports: "demo", connections: "demo", settings: "demo",
};

/** The real API client implements the same interface. Each domain project replaces its methods. */
/** Areas that can show the store's real data when the merchant picks "Live store" in the switch. Everything else stays on demo data. */
export const LIVE_AREAS: ReadonlySet<AreaKey> = new Set<AreaKey>(["money", "home", "ads"]);

export function createLiveClient(storeId?: string | null): DemoClient {
  const liveMeta = (range: { from: string; to: string }, currency: string, timezone: string) => ({ dataMode: "LIVE" as const, scenario: "no-courier" as const, currency, timezone, range });
  const needStore = () => { if (!storeId) throw new Error("Choose a store to see live data."); return storeId; };
  const notReady = (name: string) => () => Promise.reject(new Error(`Live data for ${name} is not connected yet.`));
  const base: DemoClient = {
    home: notReady("home"), advisor: notReady("advisor"), ads: notReady("ads"), regions: notReady("regions"), tracking: notReady("tracking"), trackingDetail: notReady("trackingDetail"), sessions: notReady("sessions"), sessionDetail: notReady("sessionDetail"), products: notReady("products"), productDetail: notReady("productDetail"),
    customers: notReady("customers"), money: notReady("money"), moneyTable: notReady("moneyTable"), costPerOrder: notReady("costPerOrder"), orders: notReady("orders"), ordersList: notReady("ordersList"), orderDetail: notReady("orderDetail"), delivery: notReady("delivery"), reports: notReady("reports"), reportLibrary: notReady("reportLibrary"), savedViews: notReady("savedViews"), schedules: notReady("schedules"), dataQuality: notReady("dataQuality"),
    syncHealth: notReady("syncHealth"), connections: notReady("connections"), aiClients: notReady("aiClients"), setupChecklist: notReady("setupChecklist"), settings: notReady("settings"), settingsDetail: notReady("settingsDetail"),
  };
  return {
    ...base,
    async money(range, options) {
      const res = await getMoneyStatement(needStore(), { from: range.from, to: range.to, groupBy: "day", ...compareQuery(options?.compare ?? "previous"), basis: options?.basis });
      return { data: { ...moneyDataFromResponse(res), why: whyOf(res), ...comparedOf(res) }, meta: { ...liveMeta(range, res.currency, res.range.timezone), scenario: res.courier.connected ? "bosta" : "no-courier" } };
    },
    async home(range, options) {
      const id = needStore();
      // Money is the page: without it there is nothing to show. Delivery and findings fail on their own and say so.
      const [res, delivery, feed, top, overview, attribution] = await Promise.all([
        // A role that may not see money gets a refusal here: Home still loads, with every money figure Not available for your role.
        getMoneyStatement(id, { from: range.from, to: range.to, groupBy: "day", ...compareQuery(options?.compare ?? "previous") }).catch((e: unknown) => { if ((e as { code?: string })?.code === "MONEY_RESTRICTED") return null; throw e; }),
        getDeliveryOverview(id, { from: range.from, to: range.to }).catch(() => null),
        getFindingsFeed(id, { status: "OPEN", pageSize: 50 }).then((f) => ({ items: f.items.filter((i): i is FindingItem => i.kind === "FINDING") })).catch((e: unknown) => ({ error: e instanceof Error ? e.message : "Could not load the findings." })),
        // A server that does not have the endpoint yet answers 404: Home then keeps its plain findings list.
        getTopRecommendations(id, 5).then((t) => ({ top: t })).catch((e: unknown) => ((e as { status?: number })?.status === 404 ? null : { error: e instanceof Error ? e.message : "Could not load the top recommendations." })),
        // The Home numbers in the shared metric shape, and sales by channel. A server that does not have them yet answers with an error: Home then keeps today's numbers.
        getOverviewAnalytics(id, { from: range.from, to: range.to }).catch(() => null),
        getAttribution(id, { from: range.from, to: range.to }).catch(() => null),
      ]);
      const items = "items" in feed ? feed.items : [];
      const unknown = { kind: "unknown" } as const;
      const t = res?.total;
      const assumed = res ? !res.courier.connected : false;
      const data = {
        kpis: t && res
          ? { revenue: lineNum(t.revenue.netRevenue, assumed), orders: { kind: "number", value: res.orders.counted, source: "shopify" }, adSpend: lineNum(t.adSpend), netProfit: lineNum(t.netProfit), contribution: lineNum(t.contributionAfterAds), roas: unknown }
          : { revenue: unknown, orders: unknown, adSpend: unknown, netProfit: unknown, contribution: unknown, roas: unknown },
        delivery: deliveryOf(delivery),
        daily: res ? dailyOf(res) : [],
        metrics: homeMetricsFromApi(res?.metrics, overview?.metrics && options?.compare === "year" ? withoutPrevious(overview.metrics) : overview?.metrics),
        channels: attribution ? { items: attribution.firstParty.sources.map((x) => ({ key: x.key ?? x.label, label: x.label, orders: x.orders, share: x.share === null ? null : x.share * 100 })), notAttributed: attribution.firstParty.states.noTouches } : undefined,
        topFindings: items.slice(0, 4).map(findingOf),
        trackingFindings: items.filter(isTrackingFinding).slice(0, 2).map(findingOf),
        findingsError: "error" in feed ? feed.error : undefined,
        recommendations: top === null ? undefined : "top" in top ? { items: top.top.items, totalWithDecision: top.top.totalWithDecision, checking: top.top.generation !== undefined && top.top.generation.lastSucceededAt === null && top.top.items.length === 0 } : { items: [], totalWithDecision: 0, checking: false, error: top.error },
        currency: res?.currency,
        why: whyOf(res),
        ...comparedOf(res),
        adFreshness: res ? adFreshness(res) : undefined,
        courierConnected: res ? res.courier.connected : delivery?.courierMode === "bosta",
        partial: t ? { revenue: t.revenue.netRevenue.state === "PARTIAL", adSpend: t.adSpend.state === "PARTIAL", contribution: t.contributionAfterAds.state === "PARTIAL" } : undefined,
      } as import("./types").HomeData;
      return { data, meta: { ...liveMeta(range, res?.currency ?? "", res?.range.timezone ?? "UTC"), scenario: data.courierConnected ? "bosta" : "no-courier" } };
    },
    async ads(range) {
      const res = await getAdsOverview(needStore(), { from: range.from, to: range.to }).catch((e: unknown) => { if ((e as { code?: string })?.code === "MONEY_RESTRICTED") return null; throw e; });
      // Not available for this role: an empty result, which the money cards replace with the plain state.
      if (!res) return { data: adsOf({ spend: { amount: null, knownAmount: 0 }, channels: [] } as never), meta: liveMeta(range, "", "UTC") };
      return { data: adsOf(res), meta: liveMeta(range, res.currency, res.range.timezone) };
    },
    async syncHealth() {
      const data = await getSyncHealth(needStore());
      return { data, meta: liveMeta({ from: data.day, to: data.day }, "", "UTC") };
    },
    async costPerOrder(range, compare) {
      const res = await getCostPerOrder(needStore(), { from: range.from, to: range.to, ...compareQuery(compare) });
      return { data: res, meta: liveMeta(range, res.currency, res.range.timezone) };
    },
    async moneyTable(range, granularity, options) {
      const res = await getMoneyStatement(needStore(), { from: range.from, to: range.to, groupBy: granularity, compare: false, basis: options?.basis });
      return { data: moneyRowsFromResponse(res), meta: liveMeta(range, res.currency, res.range.timezone) };
    },
  };
}

export function isDemoArea(area: AreaKey, sources: Record<AreaKey, DataSource> = AREA_SOURCES) {
  return sources[area] === "demo";
}

export function clientForArea(area: AreaKey, scenario: Scenario, today: string, sources: Record<AreaKey, DataSource> = AREA_SOURCES, live?: { storeId: string | null }): DemoClient {
  if (live && LIVE_AREAS.has(area)) return createLiveClient(live.storeId);
  return sources[area] === "live" ? createLiveClient(live?.storeId) : createDemoClient(scenario, today);
}
