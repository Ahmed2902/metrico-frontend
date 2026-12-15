import { adSpendOf, costLines, revenueOf, shippingChargedOf } from "./aggregate";
import type { AiSampleAnswer } from "./types";
import { addDays, type DemoWorld } from "./world";

/* What an assistant sees from the read-only metrico_get_money_summary tool, for the demo store, over the last seven days.
   Every number comes from the same helpers as the Money screen, so the two always agree. A cost that is only reported and not yet checked says so, and a profit that
   depends on it is not stated as final. Demo data. */
const egp = (n: number) => `${n < 0 ? "−" : ""}EGP ${Math.round(Math.abs(n)).toLocaleString("en-US")}`;

export function buildMcpSample(w: DemoWorld): AiSampleAnswer {
  const range = { from: addDays(w.today, -6), to: w.today };
  const lines = costLines(w, range);
  const sum = (category: string) => lines.filter((l) => l.category === category).reduce((s, l) => s + l.amount, 0);
  const net = revenueOf(w, range);
  const cogsAll = sum("COGS");
  const ads = adSpendOf(w, range);
  const shipping = w.scenario === "bosta" ? sum("Shipping") : shippingChargedOf(w, range);
  const fees = sum("Payment fees");
  const bosta = w.scenario === "bosta";
  return {
    tool: "metrico_get_money_summary",
    question: "What did I really make last week, after ads?",
    answer: [
      `Last 7 days (${bosta ? "delivered orders, confirmed by Bosta" : "orders assumed delivered"}):`,
      `Net revenue   ${egp(net)}`,
      `Cost of goods ${egp(-cogsAll)}`,
      `Ad spend      ${egp(-ads)}`,
      `Shipping      ${egp(-shipping)}`,
      bosta ? `Card fees     ${egp(-fees)} (as reported by Paymob, Unverified)` : `Payment fees  ${egp(-fees)}`,
      bosta
        ? `That leaves ${egp(net - cogsAll - ads - shipping - fees)} before fixed costs, with card fees as reported and not yet checked against your Paymob statement.`
        : `That leaves ${egp(net - cogsAll - ads - shipping - fees)} before fixed costs.`,
    ],
  };
}
