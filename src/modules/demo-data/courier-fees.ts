import type { Overcharges, OverchargeFlag, RateCard } from "@/modules/settings/courier-fees.api";
import { dispatched } from "./aggregate";
import type { Range } from "./types";
import { regionOf, type DemoWorld, type Region } from "./world";

/* The courier fee check for the demo stores, in the shape the server sends. Without a courier there is nothing to check. With Bosta the demo has a small rate card and a few real demo
   parcels charged above it (a COD fee over the flat fee on the card), so the flags agree with the courier fees on the demo Money screen. Real stores are checked by the server. */

const REGION_KEY: Record<Region, string> = { Cairo: "EG-C", Giza: "EG-GZ", Alexandria: "EG-ALX", Delta: "EG-DK", "Upper Egypt": "EG-AST" };
const VERIFICATION = { state: "UNVERIFIED", label: "Built, mocked", note: "Built and tested against mock courier data. It has not been checked against a real Bosta account yet." };
export const DEMO_CARD = { deliveryFee: 52, returnFee: 52, codFlat: 10, codPercent: null } as const;

export function buildDemoRateCard(w: DemoWorld): RateCard {
  if (w.scenario !== "bosta") {
    return { configured: false, needsRateCard: true, courierConnected: false, note: "Connect a courier to check its fees against your rates.", current: null, history: [], verification: VERIFICATION };
  }
  return {
    configured: true, needsRateCard: false, courierConnected: true, note: "Fees you expect Bosta to charge.",
    current: { id: "demo-card", currencyCode: "EGP", effectiveFrom: `${w.start}T00:00:00.000Z`, effectiveUntil: null, defaults: { ...DEMO_CARD }, regions: { "EG-AST": { deliveryFee: 52, returnFee: 52, codFlat: 10, codPercent: null } } },
    history: [], verification: VERIFICATION,
  };
}

export function buildDemoOvercharges(w: DemoWorld, range: Range): Overcharges {
  const empty = { flags: 0, byType: {}, byCurrency: [] };
  if (w.scenario !== "bosta") {
    return { state: "NO_COURIER", needsRateCard: false, flags: [], totals: empty, coverage: { shipmentsRead: 0, checked: 0, notChecked: { noRateCard: 0, currencyUnknown: 0, currencyMismatch: 0 }, truncated: false }, tolerance: null, note: "No courier is connected, so there are no courier fees to check.", verification: VERIFICATION };
  }
  const parcels = dispatched(w, range);
  // A COD parcel's fee is 52 plus 1% of the order total; the card expects a flat 10 for COD. The most recent big COD orders are over it.
  const over = parcels.filter((o) => o.delivery === "delivered" && o.gateway === "cod" && Math.round(o.total * 0.01) > DEMO_CARD.codFlat).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 3);
  const flags: OverchargeFlag[] = over.map((o) => {
    const region = regionOf(o.customer);
    const charged = Math.round(o.total * 0.01);
    return {
      id: `demo-${o.id}`, type: "COD_FEE_ABOVE_RATE", shipmentId: `shp-${o.id.replace("#", "")}`, trackingNumber: `BST${o.id.replace("#", "")}`, orderId: o.id, orderName: o.id, regionKey: REGION_KEY[region], regionName: region,
      currencyCode: "EGP", expected: DEMO_CARD.codFlat, charged, difference: charged - DEMO_CARD.codFlat, at: `${o.date}T12:00:00.000Z`,
      message: `The COD fee was EGP ${charged}, above the EGP ${DEMO_CARD.codFlat} on your fees.`,
    };
  });
  const overcharged = flags.reduce((s, f) => s + f.difference, 0);
  return {
    state: "CHECKED", needsRateCard: false, flags,
    totals: { flags: flags.length, byType: flags.length ? { COD_FEE_ABOVE_RATE: flags.length } : {}, byCurrency: flags.length ? [{ currencyCode: "EGP", flags: flags.length, overcharged }] : [] },
    coverage: { shipmentsRead: parcels.length, checked: parcels.length, notChecked: { noRateCard: 0, currencyUnknown: 0, currencyMismatch: 0 }, truncated: false },
    tolerance: null, note: "Parcels are compared with your expected fees.", verification: VERIFICATION,
  };
}
