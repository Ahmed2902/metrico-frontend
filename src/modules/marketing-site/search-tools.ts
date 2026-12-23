/* The small calculators, one per page. Pure functions: a box left empty is null, never 0, and a result that cannot be worked out is null.
   Break-even and refused parcels follow profit-calculator.ts. The reorder point is the server's (inventory/forecast.model.ts): ceil(units a day * (lead time + safety days)). */
export type ToolId = "break-even-roas-calculator" | "refused-parcel-cost-calculator" | "reorder-point-calculator";
export type Kind = "money" | "roas" | "units" | "days";
export type Field = { key: string; example: string; optional?: boolean; /** Largest value that makes sense, such as 100 for a percent. */ max?: number; /** The value has to be above 0. */ positive?: boolean };
export type Values = Record<string, number | null>;
export type Figure = { key: string; kind: Kind; value: number | null; main?: boolean };

const round = (n: number, places = 2) => Math.round((n + Number.EPSILON) * 10 ** places) / 10 ** places;
const v = (values: Values, key: string) => values[key] ?? 0;

export const TOOLS: Record<ToolId, { money: boolean; fields: Field[]; compute: (values: Values) => { figures: Figure[]; warning?: "noMargin" | "goalTooHigh" | "reorderNow" } }> = {
  "break-even-roas-calculator": {
    money: true,
    fields: [{ key: "price", example: "600", positive: true }, { key: "costs", example: "350" }, { key: "delivered", example: "80", positive: true, max: 100 }, { key: "goal", example: "10", optional: true, max: 100 }],
    compute: (x) => {
      const price = v(x, "price"), kept = price - v(x, "costs"), ratio = kept / price, share = v(x, "delivered") / 100, left = ratio - v(x, "goal") / 100;
      const pays = ratio > 0.01, reaches = pays && left > 0.01;
      const figures: Figure[] = [
        { key: "platform", kind: "roas", value: pays ? round(1 / (ratio * share)) : null, main: true },
        { key: "breakEven", kind: "roas", value: pays ? round(1 / ratio) : null },
        { key: "maxCost", kind: "money", value: pays ? round(kept * share) : null },
      ];
      if (x.goal !== null && x.goal !== undefined && x.goal > 0) figures.push({ key: "goalRoas", kind: "roas", value: reaches ? round(1 / (left * share)) : null });
      return { figures, warning: !pays ? "noMargin" : !reaches ? "goalTooHigh" : undefined };
    },
  },
  "refused-parcel-cost-calculator": {
    money: true,
    fields: [{ key: "orders", example: "500", positive: true }, { key: "refused", example: "20", max: 100 }, { key: "courier", example: "65" }, { key: "returnFee", example: "40" }, { key: "packaging", example: "8", optional: true }, { key: "damaged", example: "3", optional: true, max: 100 }, { key: "productCost", example: "220", optional: true }],
    compute: (x) => {
      const orders = v(x, "orders"), refusedShare = v(x, "refused") / 100, refused = orders * refusedShare, delivered = orders - refused;
      const each = v(x, "courier") + v(x, "returnFee") + v(x, "packaging") + (v(x, "damaged") / 100) * v(x, "productCost");
      const saved = refusedShare > 0 ? orders * Math.min(refusedShare, 0.05) * each : 0;
      return { figures: [
        { key: "month", kind: "money", value: round(refused * each), main: true },
        { key: "each", kind: "money", value: round(each) },
        { key: "perDelivered", kind: "money", value: delivered > 0 ? round((refused * each) / delivered) : null },
        { key: "saved", kind: "money", value: round(saved) },
      ] };
    },
  },
  "reorder-point-calculator": {
    money: false,
    fields: [{ key: "sold", example: "65", positive: true }, { key: "lead", example: "14", positive: true }, { key: "safety", example: "7" }, { key: "stock", example: "40" }, { key: "incoming", example: "0", optional: true }],
    compute: (x) => {
      const daily = v(x, "sold") / 28, point = Math.ceil(round(daily * (v(x, "lead") + v(x, "safety")), 6)), position = v(x, "stock") + v(x, "incoming");
      return { figures: [
        { key: "point", kind: "units", value: point, main: true },
        { key: "cover", kind: "days", value: round(v(x, "stock") / daily, 1) },
        { key: "left", kind: "days", value: position <= point ? 0 : Math.floor((position - point) / daily) },
        { key: "daily", kind: "units", value: round(daily, 1) },
      ], warning: position <= point ? "reorderNow" : undefined };
    },
  },
};

/** The boxes that stop a result: a needed one that is empty, 0 where 0 makes no sense, or above its limit. */
export const missingFields = (id: ToolId, values: Values) => TOOLS[id].fields.filter((f) => { const n = values[f.key]; return n === null || n === undefined ? !f.optional : (f.positive === true && n <= 0) || (f.max !== undefined && n > f.max); }).map((f) => f.key);
