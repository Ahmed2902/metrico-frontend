import type { MoneyLine, MoneyResponse } from "@/modules/business-performance/money-statement.api";

/* What an assistant answers from the read-only metrico_get_money_summary tool, for the demo store. Every amount is a line of the store's own money statement, so it is the
   same as on Home and Finance; nothing is added up here. A line the server could not work out says Unknown, and a cost that is 0 is left out. */
export const MONEY_QUESTION = { tool: "metrico_get_money_summary", question: "What did I really make this month?" };

export function moneySummaryAnswer(res: Pick<MoneyResponse, "currency" | "courier" | "total">): string[] {
  const t = res.total;
  const amount = (line: MoneyLine, sign = "") => (line.amount === null ? "Unknown" : `${sign}${res.currency} ${Math.round(line.amount).toLocaleString("en-US")}`);
  const costs: [string, MoneyLine | undefined][] = [
    ["Cost of goods", t.costs.cogs], ["Ad spend", t.adSpend], ["VAT on ad bills", t.adVat], ["Shipping", t.costs.shippingCost], ["Payment fees", t.costs.paymentFees],
    ["Returns", t.costs.returnLoss], ["Other costs", t.costs.otherCosts], ["Fixed costs", t.fixedCosts], ["One-off", t.oneOffExpenses],
  ];
  const rows: [string, string][] = [
    ["Net sales", amount(t.revenue.netRevenue)],
    ["Shipping paid", amount(t.revenue.shippingCharged, "+")],
    ...costs.filter((c): c is [string, MoneyLine] => !!c[1] && c[1].amount !== 0).map(([label, line]): [string, string] => [label, amount(line, "−")]),
  ];
  return [
    `Last 30 days (${res.courier.connected ? "delivered orders, confirmed by Bosta" : "orders assumed delivered"}):`,
    ...rows.map(([label, value]) => `${label.padEnd(16)}${value}`),
    t.netProfit.amount === null ? "What you kept is Unknown until the missing cost is added." : `You kept ${amount(t.netProfit)}.`,
  ];
}
