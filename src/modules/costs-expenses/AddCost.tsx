"use client";

import { Button, LoadingState } from "@/shared/design-system";
import { ReadError, type Ctx } from "@/modules/expenses/components/expense-kit";
import { ExpenseForm } from "@/modules/expenses/components/ExpenseForm";
import { SalaryForm } from "@/modules/expenses/components/SalaryForm";
import { TurnOnExpenses } from "@/modules/expenses/components/ExpensesSwitch";
import { StockLossForm } from "./StockLoss";
import { NewStockOrder } from "@/modules/products/components/StockOrderPanel";

export type AddKind = "stock" | "salary" | "repeating" | "once" | "loss";
const CHOICES: { id: AddKind; title: string; text: string }[] = [
  { id: "stock", title: "Stock order", text: "Products you buy to sell, like 60 striped jeans. Paid now or later." },
  { id: "salary", title: "Salary", text: "A person you pay every month, with tax and insurance if there is any." },
  { id: "repeating", title: "Repeating cost", text: "Rent, electricity, an app: anything you pay again and again." },
  { id: "once", title: "One-time cost", text: "A repair, a photo shoot, a new chair: paid once." },
  { id: "loss", title: "Lost or damaged stock", text: "Pieces that went missing or broke in your store, before anyone bought them." },
];

/** One button for every cost: it asks what it is first, then shows only that form. */
export function AddCost({ ctx, timeZone, kind, choose, lists, canSwitch, canRecordLoss, onDone }: { /** An older server does not know lost stock. */ canRecordLoss: boolean; ctx: Ctx; timeZone: string; kind: AddKind | null; choose: (kind: AddKind | null) => void; lists: { /** The store does not record expenses yet. */ missing: boolean; loading: boolean; error: string | null; reload: () => void }; canSwitch: boolean; onDone: () => void }) {
  if (!kind) return (
    <ul className="mx-costs-add" aria-label="What do you want to add?">
      {CHOICES.filter((c) => c.id !== "loss" || canRecordLoss).map((c) => <li key={c.id}><button type="button" onClick={() => choose(c.id)}><strong>{c.title}</strong><span>{c.text}</span></button></li>)}
    </ul>
  );
  return (
    <div className="mx-exp mx-stack" data-testid={`add-${kind}`}>
      <div><Button variant="ghost" onClick={() => choose(null)}>Choose something else</Button></div>
      {kind === "stock" ? <NewStockOrder storeId={ctx.storeId} currency={ctx.currency} timeZone={timeZone} onSaved={() => ctx.changed("Stock order saved.")} onClose={onDone} />
        : kind === "loss" ? <StockLossForm ctx={ctx} onDone={onDone} />
        : lists.missing ? <TurnOnExpenses storeId={ctx.storeId} canSwitch={canSwitch} onDone={ctx.changed} />
        : lists.loading ? <LoadingState lines={5} />
        : lists.error ? <ReadError what="your groups" error={lists.error} retry={lists.reload} />
        : kind === "salary" ? <SalaryForm ctx={ctx} onDone={onDone} />
        : <ExpenseForm key={kind} ctx={ctx} onDone={onDone} repeat={kind === "once" ? "ONCE" : "MONTHLY"} />}
    </div>
  );
}
