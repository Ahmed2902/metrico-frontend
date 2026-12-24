/* The free profit and break-even ROAS calculator (AHM-288). Pure functions.
   The definitions are the ones Metrico uses (backend business-performance/break-even.ts and costs/return-loss.ts):
   - contribution ratio = (sales - product cost - delivery - payment fees - other costs + delivery charged - return loss) / sales, over delivered orders;
   - break-even ROAS = 1 / contribution ratio;
   - a refused parcel brings no sales. Its loss is the delivery fee kept by the courier and the return fee. The product goes back to stock, so its cost is not a loss.
   An ad platform counts an order when it is placed, before anyone refuses it, so the ROAS it has to show is higher: divided by the share delivered. */

export type CalculatorInput = {
  price: number | null; productCost: number | null; shippingCost: number | null; shippingCharged: number | null;
  paymentFee: number | null; otherCost: number | null; deliveryRate: number | null; returnFee: number | null; adCost: number | null;
};
export type CalculatorField = keyof CalculatorInput;

/** At or below this margin no sensible ROAS pays for the ads (the server's MIN_USABLE_RATIO). */
export const MIN_USABLE_RATIO = 0.01;
const round = (value: number, places: number) => Math.round((value + Number.EPSILON) * 10 ** places) / 10 ** places;

export type CalculatorResult = {
  /** Contribution of one delivered order before ads, with its share of the refused parcels. */
  perDelivered: number;
  /** The same for one order placed, whether it is delivered or refused. It is also the most one placed order may cost in ads. */
  perPlaced: number;
  /** Contribution before ads for 1 of delivered sales. */
  ratio: number;
  /** Null when there is no margin to pay for ads. */
  breakEvenRoas: number | null;
  platformRoas: number | null;
  /** What refused parcels cost each delivered order. */
  returnLossPerDelivered: number;
  /** After ads, for one order placed. Null while the ad cost is empty. */
  profitPerPlaced: number | null;
  per100: { placed: number; delivered: number; refused: number; sales: number; shippingCharged: number; productCost: number; shippingCost: number; paymentFees: number; otherCosts: number; returnLoss: number; contribution: number };
};
export type CalculatorOutcome = { result: CalculatorResult; /** Costs left empty: they are not counted, so the real profit is lower. */ notCounted: CalculatorField[] } | { missing: CalculatorField[] };

const REQUIRED: CalculatorField[] = ["price", "productCost", "deliveryRate"];
const COSTS: CalculatorField[] = ["shippingCost", "paymentFee", "otherCost", "returnFee"];

export function calculate(input: CalculatorInput): CalculatorOutcome {
  const missing = REQUIRED.filter((k) => input[k] === null || (k !== "productCost" && input[k]! <= 0) || (k === "deliveryRate" && input[k]! > 100));
  if (missing.length) return { missing };
  const notCounted = COSTS.filter((k) => input[k] === null && !(k === "returnFee" && input.deliveryRate === 100));
  const n = (k: CalculatorField) => input[k] ?? 0;
  const delivered = n("deliveryRate"), refused = 100 - delivered;
  const sales = delivered * n("price");
  const returnLoss = refused * (n("shippingCost") + n("returnFee"));
  const per100 = {
    placed: 100, delivered, refused, sales, shippingCharged: delivered * n("shippingCharged"), productCost: delivered * n("productCost"),
    shippingCost: delivered * n("shippingCost"), paymentFees: delivered * n("paymentFee"), otherCosts: delivered * n("otherCost"), returnLoss, contribution: 0,
  };
  per100.contribution = per100.sales + per100.shippingCharged - per100.productCost - per100.shippingCost - per100.paymentFees - per100.otherCosts - per100.returnLoss;
  const ratio = round(per100.contribution / sales, 4);
  const usable = ratio > MIN_USABLE_RATIO;
  const perPlaced = round(per100.contribution / 100, 2);
  return {
    notCounted,
    result: {
      perDelivered: round(per100.contribution / delivered, 2), perPlaced, ratio,
      breakEvenRoas: usable ? round(1 / ratio, 2) : null,
      platformRoas: usable ? round(1 / (ratio * (delivered / 100)), 2) : null,
      returnLossPerDelivered: round(returnLoss / delivered, 2),
      profitPerPlaced: input.adCost === null ? null : round(perPlaced - input.adCost, 2),
      per100,
    },
  };
}

/** Text from a number box. Empty or not a number is null, never 0. Arabic digits and separators are read too. */
export function readNumber(text: string): number | null {
  const plain = text.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/٫/g, ".").replace(/[٬\s]/g, ",");
  // A comma or space only separates thousands: "12,50" is not read as 1250.
  return /^(\d*|\d{1,3}(,\d{3})+)(\.\d*)?$/.test(plain) && /\d/.test(plain) ? Number(plain.replace(/,/g, "")) : null;
}
