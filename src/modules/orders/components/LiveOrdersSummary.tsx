"use client";

import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { ORDER_VALUE_NOTE, SALES_WITHOUT_TAX_FLAG } from "@/shared/lib/vat";
import { useEffect, useState } from "react";
import type { ValueState } from "@/shared/design-system";
import { getMoneyStatement } from "@/modules/business-performance/money-statement.api";
import { getOverviewAnalytics } from "@/modules/analytics/analytics.api";
import { listFeeGateways } from "@/modules/costs/payment-fees.api";
import { getAttribution } from "@/modules/tracking/storefront.api";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { RESTRICTED_TEXT } from "@/shared/lib/money-access";
import { egp } from "@/shared/lib/display-currency";
import { getDeliveryOverview, type DeliveryOverview } from "../delivery.api";
import { OrdersSummary, type SummaryRead } from "./OrdersSummary";

/* The Orders summary on the store's real data. Five reads, each on its own: one that fails says so in its card and the rest still show.
   Every number is the server's. A refunded order is still a fulfilled or unfulfilled one, so refunds are said beside the chart and are not a part of it. */

const FAILED = { error: "This could not be read. Refresh to try again." };
type MoneyMetrics = { netRevenue?: { value: number | null } };
const num = (v: number | null | undefined): ValueState => (typeof v === "number" ? { kind: "number", value: v } : { kind: "unknown" });

export function LiveOrdersSummary({ storeId }: { storeId: string }) {
  const { filters } = useSharedFilters();
  const [overview, setOverview] = useState<DeliveryOverview | "failed" | null>(null);
  const [money, setMoney] = useState<MoneyMetrics | null>(null);
  const [aov, setAov] = useState<number | null>(null);
  const [payments, setPayments] = useState<SummaryRead>(null);
  const [sources, setSources] = useState<SummaryRead>(null);
  const [untracked, setUntracked] = useState(0);
  const withoutVat = useStoreFlag(SALES_WITHOUT_TAX_FLAG);
  useEffect(() => {
    let cancelled = false;
    const keep = <T,>(set: (v: T) => void) => (v: T) => { if (!cancelled) set(v); };
    const q = { from: filters.from, to: filters.to };
    setOverview(null); setMoney(null); setAov(null); setPayments(null); setSources(null); setUntracked(0);
    getDeliveryOverview(storeId, q).then(keep(setOverview), () => keep(setOverview)("failed"));
    // A role that may not see money is refused here; the tiles then say so themselves.
    getMoneyStatement(storeId, { ...q, groupBy: "day", compare: false }).then((m) => keep(setMoney)((m.metrics ?? {}) as MoneyMetrics), () => keep(setMoney)({}));
    // Money has no average order value; the overview does.
    getOverviewAnalytics(storeId, q).then((a) => keep(setAov)(a.metrics?.aov?.value ?? null), () => keep(setAov)(null));
    listFeeGateways(storeId, q).then((g) => keep(setPayments)(g.gateways.map((x) => ({ key: x.gatewayName, label: x.gatewayName, value: x.orders ?? 0 }))), (e: unknown) => keep(setPayments)((e as { code?: string })?.code === "MONEY_RESTRICTED" ? { error: RESTRICTED_TEXT } : FAILED));
    getAttribution(storeId, q).then((a) => { keep(setSources)(a.firstParty.sources.map((s) => ({ key: s.key ?? s.label, label: s.label, value: s.orders }))); keep(setUntracked)(a.firstParty.states.noTouches); }, () => keep(setSources)(FAILED));
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to]);

  const o = overview && overview !== "failed" ? overview.shopify : null;
  const assumed = overview && overview !== "failed" && overview.courierMode === "none" ? "Delivery assumed: no courier connected" : undefined;
  const refunds = o ? [o.refunded ? `${o.refunded.toLocaleString("en-US")} refunded` : "", o.partiallyRefunded ? `${o.partiallyRefunded.toLocaleString("en-US")} partly refunded` : ""].filter(Boolean) : [];
  return (
    <OrdersSummary
      kpis={[
        { label: "Orders", icon: "cart", state: num(o?.orders), hint: "Placed in these dates" },
        { label: "Net sales", icon: "money", state: num(money?.netRevenue?.value), format: egp, hint: assumed },
        { label: "Average order value", icon: "bag", state: num(aov), format: egp, hint: withoutVat ? ORDER_VALUE_NOTE : undefined },
        { label: "Cancelled orders", icon: "back", state: num(o?.cancelled) },
      ]}
      orders={o?.orders ?? null}
      statuses={overview === null ? null : overview === "failed" ? FAILED : [
        { key: "fulfilled", label: "Fulfilled", value: o!.fulfilled }, { key: "partially fulfilled", label: "Partially fulfilled", value: o!.partiallyFulfilled }, { key: "unfulfilled", label: "Unfulfilled", value: o!.unfulfilled },
        { key: "other", label: "Other status", value: o!.other }, { key: "unknown", label: "Status not known", value: o!.unknown }, { key: "cancelled", label: "Cancelled", value: o!.cancelled },
      ]}
      statusNote={refunds.length ? `Of these orders, ${refunds.join(" and ")}.` : undefined}
      payments={payments}
      sources={sources}
      sourceNote={untracked > 0 ? `${untracked.toLocaleString("en-US")} orders have no known source.` : undefined}
    />
  );
}
