"use client";

import Link from "next/link";
import { Badge, figure } from "@/shared/design-system";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { date as dayText, monthName } from "@/modules/expenses/expenses.model";
import type { Ctx } from "@/modules/expenses/components/expense-kit";
import { ExpenseDetail } from "@/modules/expenses/components/ExpenseDetail";
import { SalaryDetail } from "@/modules/expenses/components/SalaryDetail";
import { StockOrderPanel } from "@/modules/products/components/StockOrderPanel";
import type { CostRow } from "./costs-expenses.api";
import { RemoveLoss } from "./StockLoss";
import { AUTOMATIC_LINK, amountText, kindLabel, profitNote, repeatLabel, rowState, vatLine } from "./costs-expenses.model";

/** One cost of the month: what it is, what it puts into profit, and everything that can be done with it. */
export function RowPanel({ row, month, ctx, message, timeZone, onGone, onChanged }: { row: CostRow; month: string; ctx: Ctx; message: string; timeZone: string; /** It was removed or ended here. */ onGone: () => void; /** Something was saved: the list reads again. */ onChanged: () => void }) {
  const money = (n: number) => exactAmount(n, ctx.currency), state = rowState(row), vat = vatLine(row, money), link = row.source === "AUTOMATIC" ? AUTOMATIC_LINK[row.kind] : undefined;
  return (
    <div className="mx-stack mx-costs-panel" data-testid="cost-panel" data-source={row.source}>
      <div className="mx-costs-panel-top">
        <p><Badge tone="neutral">{kindLabel(row.kind)}</Badge> <span className="mx-note">{repeatLabel(row)}</span> {state ? <Badge tone={state.tone}>{state.text}</Badge> : null}</p>
        {row.details && row.source !== "EXPENSE" && row.source !== "SALARY" ? <p data-testid="cost-details">{row.details}</p> : null}
        <dl className="mx-tiles">
          <div><dt>{row.source === "STOCK_ORDER" ? "The whole order" : `In ${monthName(month, ctx.today)}`}</dt><dd>{figure(amountText({ amount: row.amount, knownAmount: row.knownAmount }, money))}</dd>{vat ? <dd className="mx-note">{vat}</dd> : null}</div>
          <div><dt>In this month&apos;s profit</dt><dd data-testid="cost-in-profit">{figure(amountText(row.inProfit, money))}</dd></div>
        </dl>
        <p className="mx-note" data-testid="cost-profit-note">{profitNote(row)}</p>
      </div>
      {row.source === "EXPENSE" ? <ExpenseDetail id={row.id!} ctx={ctx} message={message} onGone={onGone} />
        : row.source === "SALARY" ? <div className="mx-exp"><SalaryDetail id={row.id!} ctx={ctx} onDone={onGone} /></div>
        : row.source === "STOCK_ORDER" ? <StockOrderPanel storeId={ctx.storeId} id={row.id!} demo={ctx.demo} canEdit={ctx.canEdit} timeZone={timeZone} onChanged={onChanged} />
        : row.source === "STOCK_LOSS" ? <RemoveLoss row={row} ctx={ctx} onGone={onGone} />
        : row.source === "OLD_COST" ? <p>This cost was entered before payments had dates{row.date ? `, on ${dayText(row.date, ctx.today)}` : ""}. <Link className="mx-card-link" href="/app/finance?tab=expenses&view=settings&part=all">Change it under Cost settings</Link></p>
        : link ? <p><Link className="mx-card-link" href={link.href}>{link.label}</Link></p> : null}
    </div>
  );
}
