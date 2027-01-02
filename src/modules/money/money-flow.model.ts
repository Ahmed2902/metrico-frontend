import type { FlowPart } from "@/shared/design-system/kit";
import type { MoneyRow, WaterfallStep } from "@/modules/demo-data/types";

/* The statement's own lines as a flow: what came in on one side, every cost and what is left on the other. Nothing is estimated: a line that is only partly known is drawn at its known part and says so,
   and whatever the known lines do not account for is one open band called "Not known yet". */

const NAME: Record<string, string> = { cogs: "Product cost", shipping: "Shipping", refused: "Refused orders", "shipping-charged": "Customer shipping" };
const COLOR: Record<string, string> = {
  discounts: "var(--mx-text-muted)", refunds: "var(--mx-border-strong)", cogs: "var(--mx-chart-1)", ads: "var(--mx-chart-2)", "ad-vat": "var(--mx-warning)", shipping: "var(--mx-chart-5)", fees: "var(--mx-chart-6)",
  refused: "var(--mx-danger)", vat: "var(--mx-text-muted)", "return-loss": "var(--mx-danger)", fixed: "var(--mx-chart-4)", other: "var(--mx-text-secondary)", "one-offs": "var(--mx-text-secondary)", profit: "var(--mx-chart-3)",
};
const amountOf = (s: WaterfallStep): number | null => ("value" in s.amount && typeof s.amount.value === "number" ? s.amount.value : null);
export type StatementFlow = { inflows: FlowPart[]; outflows: FlowPart[]; /** Names of lines that are not fully known. */ unknown: string[]; loss: number | null };

export function statementFlow(steps: WaterfallStep[], format: (n: number) => string): StatementFlow | null {
  const gross = steps.find((s) => s.id === "gross");
  const grossValue = gross ? amountOf(gross) ?? gross.atLeast ?? null : null;
  // Without gross sales there is nothing for the bands to be a share of.
  if (grossValue === null || grossValue <= 0) return null;
  const share = (n: number) => `${Number(((n / grossValue) * 100).toFixed(1))}%`;
  const unknown: string[] = [];
  const part = (s: WaterfallStep): FlowPart => {
    const v = amountOf(s), label = NAME[s.id] ?? s.label;
    if (v === null) unknown.push(label);
    const known = v ?? s.atLeast ?? 0;
    return { key: s.id, label, value: known, display: v === null ? `At least ${format(known)}` : format(known), share: v === null ? undefined : share(known), color: COLOR[s.id] ?? "var(--mx-border-strong)" };
  };
  const inflows = steps.filter((s) => s.kind === "plus").map((s) => ({ ...part(s), color: s.id === "gross" ? "var(--mx-chart-1)" : "var(--mx-chart-5)", share: undefined }));
  const outflows = steps.filter((s) => s.kind === "minus").map(part);
  const profitStep = steps.find((s) => s.id === "profit");
  const profit = profitStep ? amountOf(profitStep) : null;
  if (profitStep && profit === null) unknown.push(profitStep.label);
  if (profit !== null && profit > 0) outflows.push({ key: "profit", label: "Net profit", value: profit, display: format(profit), share: share(profit), color: COLOR.profit! });
  // A loss is money put in from outside the sales, so it joins the side money comes from.
  if (profit !== null && profit < 0) inflows.push({ key: "loss", label: "Loss", value: -profit, display: format(-profit), share: undefined, color: "var(--mx-danger)" });
  const sum = (list: FlowPart[]) => list.reduce((t, p) => t + Math.max(0, p.value), 0);
  const rest = sum(inflows) - sum(outflows);
  if (unknown.length > 0 && rest > 0) outflows.push({ key: "open", label: "Not known yet", value: rest, display: "—", color: "var(--mx-border-strong)", open: true });
  return { inflows, outflows, unknown, loss: profit !== null && profit < 0 ? -profit : null };
}

/** Money in is net revenue and money out is every cost of the period. A period that is not fully known is drawn with its known part and says "at least". */
export function inOutPoints(rows: MoneyRow[], label: (row: MoneyRow) => string) {
  return rows.map((r) => {
    const out = r.costs ?? (r.costs === undefined && !r.partial?.length ? r.net - r.profit : null), part = out === null ? r.knownCosts ?? null : null;
    const a = !!r.partial?.includes("net"), b = part !== null;
    return { key: `${r.from}-${r.to}`, label: label(r), a: r.net, b: out ?? part, ...(a || b ? { atLeast: { a, b } } : {}) };
  });
}
