"use client";

import { useEffect, useState } from "react";
import { Button, EmptyState, LoadingState } from "@/shared/design-system";
import { PreviousPeriodOnly } from "@/shared/filters/Comparison";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import type { Metric } from "@/shared/design-system/kit";
import type { DeliveryBoard as Board } from "@/modules/demo-data/types";
import { getMoneyStatement, type MoneyLine, type MoneyResponse } from "@/modules/business-performance/money-statement.api";
import { listFeeGateways } from "@/modules/costs/payment-fees.api";
import { getDeliveryOverview, type DeliveryOverview, type MetricValue } from "../delivery.api";
import { getReturns, getRightNow, type ReturnsRead, type RightNow } from "../delivery-boards.api";
import { FUNNEL_LABEL, FUNNEL_ORDER } from "../delivery.model";
import { DeliveryBoard } from "./DeliveryBoard";

/* The Delivery board on the store's real data. It builds the same board the sample data builds, from the delivery, shipment, money and payment reads,
   so the screen is the same one in both modes. Nothing is worked out here beyond putting a number where the board expects it: a figure the server
   could not work out is Unknown, never 0. */

const metric = (value: number | null, state: Metric["state"], goodWhen: Metric["goodWhen"] = "up"): Metric => ({
  value, knownValue: value, state: value === null ? "UNKNOWN" : state, previous: null, change: null, goodWhen, series: null, share: null, sources: [], coverage: null,
});
const fromLine = (line: MoneyLine | undefined, state: Metric["state"], goodWhen: Metric["goodWhen"] = "up"): Metric => {
  const m = metric(line && line.state === "KNOWN" ? line.amount : null, state, goodWhen);
  return line && line.state !== "KNOWN" ? { ...m, knownValue: line.knownAmount } : m;
};
const fromValue = (v: MetricValue | undefined, state: Metric["state"], goodWhen: Metric["goodWhen"] = "up"): Metric => metric(v && v.state === "AVAILABLE" ? v.value : null, state, goodWhen);

type Reads = { overview: DeliveryOverview; right: RightNow; returns: ReturnsRead; /** Null for a role that may not see money: the money cards say so, and the rest of the board stays. */ money: MoneyResponse | null; gateways: { gatewayName: string; orders?: number; amount?: number | null }[] | null };

export function buildLiveBoard(r: Reads): Board {
  const courier = r.overview.courierMode === "bosta" && r.overview.courier.outcomes !== null;
  const out = r.overview.courier.outcomes;
  const shop = r.overview.shopify;
  const state: Metric["state"] = courier ? "COURIER_CONFIRMED" : "MEASURED";
  const rates = (rows: { key: string; label: string; returnToOriginRate: { value: number | null } }[]) =>
    rows.map((g) => ({ key: g.key, label: g.label, rate: metric(g.returnToOriginRate.value === null ? null : g.returnToOriginRate.value * 100, "COURIER_CONFIRMED", "down") }));
  const stages = r.money?.moneyFlow?.stages ?? [];
  const courierCash = stages.find((s) => s.id === "COURIER_CASH");
  const onTheRoad = r.right.courierConnected ? r.right.groups.reduce<number | null>((t, g) => (t === null || g.cashToCollect.amount === null ? null : t + g.cashToCollect.amount), 0) : null;
  const gatewayOrders = (r.gateways ?? []).reduce((t, g) => t + (g.orders ?? 0), 0);
  const ret = r.returns.courierConnected ? r.returns : null;
  return {
    courierConnected: courier,
    delivered: metric(courier && out ? out.delivered : shop.fulfilled, state),
    avgDays: courier ? fromValue(r.overview.courier.averageDeliveryDays, "COURIER_CONFIRMED", "down") : null,
    outcomes: courier && out
      ? FUNNEL_ORDER.filter((k) => out.funnel[k] > 0).map((k) => ({ key: k, label: FUNNEL_LABEL[k], value: out.funnel[k] }))
      : [
        { key: "fulfilled", label: "Fulfilled", value: shop.fulfilled }, { key: "partial", label: "Partly fulfilled", value: shop.partiallyFulfilled },
        { key: "unfulfilled", label: "Not fulfilled", value: shop.unfulfilled }, { key: "cancelled", label: "Cancelled", value: shop.cancelled }, { key: "other", label: "Other status", value: shop.other }, { key: "unknown", label: "Status not known", value: shop.unknown },
      ].filter((o) => o.value > 0),
    // A refunded order also has a fulfilment status, so it is said beside the chart and is not one more part of it.
    // The card above counts what stayed with the customer; the chart counts every parcel that reached them.
    returnedAfter: courier && out ? out.returnedAfterDelivery : undefined,
    refunded: courier ? undefined : shop.refunded ?? undefined,
    shipping: {
      paid: fromLine(r.money?.total.revenue.shippingCharged, "MEASURED"),
      fees: courier ? fromLine(r.money?.total.costs.shippingCost, "COURIER_CONFIRMED", "down") : null,
      covered: courier ? metric(null, "UNKNOWN") : null,
    },
    rightNow: r.right.courierConnected ? r.right.groups.map((g) => ({ key: g.group, label: g.label, value: g.count, waitsOnYou: g.group === "WAITING_ON_YOU" })) : null,
    cash: courier ? { onTheRoad: metric(onTheRoad, "COURIER_CONFIRMED"), collectedNotPaid: fromLine(courierCash ? { amount: courierCash.amount, knownAmount: courierCash.knownAmount, state: courierCash.state === "PARTIAL" ? "PARTIAL" : courierCash.state === "KNOWN" ? "KNOWN" : "UNKNOWN", coverage: null, sources: [], notes: [] } : undefined, "COURIER_CONFIRMED"), paidOut: metric(null, "UNKNOWN") } : null,
    pay: r.gateways === null ? null : r.gateways.filter((g) => (g.orders ?? 0) > 0).map((g) => ({ key: g.gatewayName, label: g.gatewayName, orders: g.orders ?? 0, share: gatewayOrders > 0 ? ((g.orders ?? 0) / gatewayOrders) * 100 : 0 })),
    returns: courier && ret && out ? {
      returned: metric(ret.returned, "COURIER_CONFIRMED", "down"),
      costPerReturn: metric(ret.cost?.perReturn ?? null, "COURIER_CONFIRMED", "down"),
      byProduct: rates(out.byProduct),
    } : null,
    areas: courier && ret ? ret.areas.rows.map((a) => ({ key: a.area, label: a.area, rate: metric(a.returnRate, "COURIER_CONFIRMED", "down") })) : null, // already a percent, unlike the product rates above
  };
}

/** A role that may not see money is refused these two reads. Any other failure is a failure. */
const noMoney = <T,>(instead: T) => (e: unknown): T => { if ((e as { code?: string })?.code === "MONEY_RESTRICTED") return instead; throw e; };

export function LiveDeliveryBoard({ storeId, link }: { storeId: string; link: (href: string) => string }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<Reads | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    const q = { from: filters.from, to: filters.to };
    Promise.all([getDeliveryOverview(storeId, q), getRightNow(storeId), getReturns(storeId, q), getMoneyStatement(storeId, q).catch(noMoney(null)), listFeeGateways(storeId, q).catch(noMoney(null))])
      .then(([overview, right, returns, money, gw]) => { if (!cancelled) setData({ overview, right, returns, money, gateways: (gw?.gateways ?? null) as Reads["gateways"] }); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load delivery."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, n]);
  if (error) return <EmptyState title="Could not load the delivery summary" description={error} action={<Button onClick={() => setN((v) => v + 1)}>Reload the summary</Button>} />;
  if (!data) return <LoadingState />;
  return <PreviousPeriodOnly yearNote={'Only cost per delivered order compares with last year here. Choose "Previous period" under Compare to in the dates to see the other changes.'}><DeliveryBoard board={buildLiveBoard(data)} link={link} live /></PreviousPeriodOnly>;
}
