import { api } from "@/shared/lib/api";

/* Courier fee check (backend AHM-275): /v1/stores/:storeId/costs/shipping/{rate-card,overcharges}. A merchant types what the courier should charge (a delivery fee, a return fee, and a COD fee
   that is a flat amount or a percent), per governorate where it differs. Metrico then flags parcels where the courier charged more. Reads need the money role; saving needs an owner or admin.
   The server does every comparison. It is built against mocked courier data until AHM-204, and says so in `verification`. */

export type FeeSet = { deliveryFee: number | null; returnFee: number | null; codFlat: number | null; codPercent: number | null };
export type RateCard = {
  configured: boolean;
  needsRateCard: boolean;
  courierConnected: boolean;
  note: string;
  current: { id: string; currencyCode: string; effectiveFrom: string; effectiveUntil: string | null; defaults: FeeSet; regions: Record<string, FeeSet> } | null;
  history: { id?: string; currencyCode?: string; effectiveFrom?: string; effectiveUntil?: string | null }[];
  verification: Verification;
};
export type Verification = { state: string; label: string; note: string };

export type FlagType = "DELIVERY_FEE_ABOVE_RATE" | "COD_FEE_ABOVE_RATE" | "RETURN_FEE_ABOVE_RATE" | "DUPLICATE_RETURN_CHARGE";
export type OverchargeFlag = {
  id: string; type: FlagType; shipmentId: string; trackingNumber: string | null; orderId: string | null; orderName: string | null; regionKey: string | null; regionName: string | null;
  currencyCode: string; expected: number | null; charged: number; difference: number; at: string; message: string;
};
export type Overcharges = {
  state: "NO_COURIER" | "NO_RATE_CARD" | "CHECKED";
  needsRateCard: boolean;
  flags: OverchargeFlag[];
  totals: { flags: number; byType: Partial<Record<FlagType, number>>; byCurrency: { currencyCode: string; flags: number; overcharged: number }[] };
  coverage: { shipmentsRead: number; checked: number; notChecked: { noRateCard: number; currencyUnknown: number; currencyMismatch: number }; truncated: boolean };
  tolerance: unknown;
  note: string;
  verification: Verification;
};

export type FeeSetInput = { deliveryFee?: number; returnFee?: number; codFlat?: number; codPercent?: number };
export type RateCardInput = FeeSetInput & { currencyCode?: string; regions?: ({ regionKey: string } & FeeSetInput)[]; effectiveFrom?: string };

const base = (storeId: string) => `/v1/stores/${storeId}/costs/shipping`;
export const getRateCard = (storeId: string) => api<RateCard>(`${base(storeId)}/rate-card`);
export const putRateCard = (storeId: string, input: RateCardInput) => api<RateCard>(`${base(storeId)}/rate-card`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
export const getOvercharges = (storeId: string, days = 30) => api<Overcharges>(`${base(storeId)}/overcharges?days=${days}`);
