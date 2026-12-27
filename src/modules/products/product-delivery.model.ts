/* With a courier, product money is that of delivered orders only, on the day Money counts them (backend: `revenueBasis: "DELIVERED"` and `delivery` on each product and on the
   totals). Without a courier both are absent and nothing is said. The three counts are dated by the day the parcel was closed, so they need not add up to the units sold: they are
   shown as they come and never added or subtracted. Pure functions. */
export type ProductDelivery = { countedUnits: number; waitingUnits: number; notDeliveredUnits: number };
export type RevenueBasis = "DELIVERED" | string;

export const DELIVERED_NOTE = "Revenue, cost and profit are those of delivered orders only, as in Money. Units sold are what customers ordered.";
export const isDelivered = (basis: RevenueBasis | null | undefined) => basis === "DELIVERED";
const n = (x: number) => x.toLocaleString("en-US");

/** "4 on their way · 2 not delivered", leaving out what there is none of. Null when there is nothing to say. */
export const deliveryParts = (d: ProductDelivery | null | undefined): string[] => (!d ? [] : [d.waitingUnits > 0 ? `${n(d.waitingUnits)} on their way` : null, d.notDeliveredUnits > 0 ? `${n(d.notDeliveredUnits)} not delivered` : null].filter((x): x is string => x !== null));
export const deliveryText = (d: ProductDelivery | null | undefined): string | null => deliveryParts(d).join(" · ") || null;
/** Units were ordered but none counts yet, so there is no margin to work out: that is not a missing figure. */
export const nothingDelivered = (d: ProductDelivery | null | undefined) => !!d && d.countedUnits === 0;
export const NOTHING_DELIVERED = "No delivered orders in this period";
