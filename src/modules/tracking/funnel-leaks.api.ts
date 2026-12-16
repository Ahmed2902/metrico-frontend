import { api } from "@/shared/lib/api";

/* Where orders are lost (backend AHM-307) and orders cancelled before shipping (AHM-308). A source with too few visits is counted and not judged. A figure the server cannot work out is
   null: Unknown, never 0. */
export type LeakStep = "VISIT_TO_CART" | "CART_TO_CHECKOUT" | "CHECKOUT_TO_ORDER";
export type StepCell = { count: number | null; shareOfVisits: number | null };
export type ChannelRow = { label: string; sessions: number; addToCart: StepCell; checkout: StepCell; ordered: StepCell; sources?: ChannelRow[] };
export type FunnelLeaks = {
  leaks: { source: { key: string; label: string }; step: LeakStep; stepLabel: string; visits: number; rate: number | null; storeRate: number | null; previousRate: number | null; ordersLost: number | null; ordersLostVsPrevious: number | null }[];
  hiddenForTooFewVisits: number;
  unfinishedCheckouts: { count: number | null; previousCount: number | null; aov: number | null; estimatedRevenue: number | null; basis?: string };
  channels: ChannelRow[];
  byCollection?: { state: string; reason?: string } | unknown;
};
export type Cancelled = {
  cancelled: number; orders: number; cancelRate: number | null; previous: { cancelled: number; orders: number; cancelRate: number | null } | null; change: { points: number | null } | null;
  reasons: { reason: string; label: string; count: number; sharePercent: number | null; previousCount: number | null }[]; basis?: string;
};
const range = (q: { from?: string; to?: string; days?: number }) => { const p = new URLSearchParams(); if (q.from && q.to) { p.set("from", q.from); p.set("to", q.to); } else p.set("days", String(q.days ?? 30)); return p.toString(); };
export const getFunnelLeaks = (storeId: string, q: { from?: string; to?: string; days?: number } = {}) => api<FunnelLeaks>(`/v1/stores/${storeId}/tracking/funnel/leaks?${range(q)}`);
export const getCancelled = (storeId: string, q: { from?: string; to?: string; days?: number } = {}) => api<Cancelled>(`/v1/stores/${storeId}/orders/cancelled?${range(q)}`);
