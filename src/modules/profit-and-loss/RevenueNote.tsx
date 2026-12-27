import { exactAmount } from "@/modules/business/cash-forecast.model";
import { pendingLine } from "@/modules/money/money-basis.model";
import type { ProfitAndLoss } from "./profit-and-loss.api";

type Revenue = Partial<ProfitAndLoss["revenue"]> | undefined;

/** How the sales of a statement were counted, in the server's words. */
export function RevenueNote({ revenue }: { revenue: Revenue }) {
  return revenue?.note && (revenue.assumed || revenue.basis === "DELIVERED") ? <p className="mx-note" style={{ margin: 0 }} data-testid="pnl-revenue-note">{revenue.note}</p> : null;
}

/** Orders placed in the month that are not delivered yet. They are in no figure. A month closed before this was counted has none. */
export function PendingOrders({ revenue, currency }: { revenue: Revenue; currency: string }) {
  const line = revenue?.pending && revenue.pending.orders > 0 ? pendingLine(revenue.pending, (n) => exactAmount(n, currency)) : null;
  return line ? <p className="mx-note" style={{ margin: 0 }} data-testid="pnl-pending"><strong>Pending:</strong> {line.text}{line.unknownNote ? ` ${line.unknownNote}` : ""}</p> : null;
}
