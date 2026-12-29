"use client";

import { useRef, useState } from "react";
import { Button } from "@/shared/design-system";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { listVariantCosts, type VariantCostRow } from "@/modules/costs/costs.api";
import { useRead, useSave, type Ctx } from "@/modules/expenses/components/expense-kit";
import { date as dayText } from "@/modules/expenses/expenses.model";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { createStockLoss, removeStockLoss, type CostRow, type LossReason } from "./costs-expenses.api";
import { blankLoss, buildLoss, productName, type LossDraft } from "./costs-expenses.model";

const SHOWN = 50;

/** Pieces that were lost or damaged in the store. They were paid for and never sold, so their cost counts on that day. The server says what they cost. */
export function StockLossForm({ ctx, onDone }: { ctx: Ctx; onDone: () => void }) {
  const [d, setD] = useState<LossDraft>(() => blankLoss(ctx.today)), [search, setSearch] = useState(""), [asked, setAsked] = useState("");
  const [chosen, setChosen] = useState<VariantCostRow | null>(null), [tried, setTried] = useState(false), [needsCost, setNeedsCost] = useState(false);
  const save = useSave(), request = useRef({ of: "", id: "" }), typing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const list = useRead(() => listVariantCosts(ctx.storeId, { search: asked, limit: SHOWN }), ctx.storeId, asked);
  const found = list.data?.variants ?? [], options = chosen && !found.some((v) => v.variantId === chosen.variantId) ? [chosen, ...found] : found;
  const built = buildLoss(d, ctx.today), set = (change: Partial<LossDraft>) => setD((p) => ({ ...p, ...change }));
  const noCost = needsCost || (chosen !== null && !chosen.hasCost);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setTried(true);
    if (!built.value) { save.setErrors([]); return; }
    // The same entry sent twice is one loss. A changed form is a new one.
    const of = JSON.stringify(built.value), body = built.value;
    if (request.current.of !== of) request.current = { of, id: crypto.randomUUID() };
    await save.run(() => createStockLoss(ctx.storeId, { ...body, clientRequestId: request.current.id }).catch((x: unknown) => { if ((x as { code?: string } | null)?.code === "STOCK_LOSS_NEEDS_COST") setNeedsCost(true); throw x; }),
      (x) => { ctx.changed(`${x.units} × ${x.title}: ${exactAmount(x.amount, ctx.currency)} counts as a cost on ${dayText(x.date, ctx.today)}.`); onDone(); });
  }
  return (
    <form className="mx-exp-form" aria-label="Record lost or damaged stock" noValidate onSubmit={(e) => void submit(e)}>
      <p className="mx-note">Not for items customers sent back. Those are counted in Returns.</p>
      <Field label="Find a product"><input type="search" value={search} autoComplete="off" placeholder="Name, variant or SKU" onChange={(e) => { const text = e.target.value; setSearch(text); clearTimeout(typing.current); typing.current = setTimeout(() => setAsked(text.trim()), 250); }} /></Field>
      <Field label="Product" hint={list.error ? `Could not load your products. ${list.error}` : list.data && list.data.total > SHOWN ? `The first ${SHOWN} of ${list.data.total.toLocaleString("en-US")} are listed. Search to find the others.` : undefined}>
        <select value={d.variantId} onChange={(e) => { const next = options.find((v) => v.variantId === e.target.value) ?? null; setChosen(next); setNeedsCost(false); set({ variantId: next?.variantId ?? "" }); }}>
          <option value="">{list.loading ? "Loading your products…" : options.length ? "Choose a product" : "No product matches"}</option>
          {options.map((v) => <option key={v.variantId} value={v.variantId}>{productName(v)}{v.sku ? ` · ${v.sku}` : ""}</option>)}
        </select>
      </Field>
      <div className="mx-exp-two">
        <Field label="What happened"><select value={d.reason} onChange={(e) => set({ reason: e.target.value as LossReason })}><option value="DAMAGED">Damaged</option><option value="LOST">Lost</option></select></Field>
        <Field label="Pieces"><input inputMode="numeric" autoComplete="off" value={d.units} onChange={(e) => set({ units: e.target.value })} /></Field>
      </div>
      <div className="mx-exp-two">
        <Field label="Day"><input type="date" max={ctx.today} value={d.date} onChange={(e) => { setNeedsCost(false); set({ date: e.target.value }); }} /></Field>
        <Field label={`Cost of one piece (${ctx.currency})`} hint={noCost ? "The cost of this product is not known. Enter what one piece cost you." : "Leave empty to use the product cost of that day."}><input inputMode="decimal" autoComplete="off" value={d.unitCost} onChange={(e) => set({ unitCost: e.target.value })} /></Field>
      </div>
      <Field label="Note (optional)"><textarea rows={2} maxLength={500} value={d.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      <p className="mx-note">This does not change your stock in Shopify. Update it there yourself.</p>
      <FormErrors errors={[...(tried ? built.errors ?? [] : []), ...save.errors]} />
      <div className="mx-row"><Button variant="primary" type="submit" disabled={save.busy}>{save.busy ? "Saving…" : "Record it"}</Button></div>
    </form>
  );
}

/** An entry is never edited: a wrong one is removed and recorded again. */
export function RemoveLoss({ row, ctx, onGone }: { row: CostRow; ctx: Ctx; onGone: () => void }) {
  const [asking, setAsking] = useState(false), save = useSave();
  if (!ctx.canEdit) return null;
  if (!asking) return <div><Button onClick={() => setAsking(true)}>Remove</Button></div>;
  return (
    <div className="mx-exp-inline" data-testid="remove-loss">
      <p>Remove it only if it was entered by mistake. Its cost then leaves your profit. To correct it, remove it and record it again.</p>
      <FormErrors errors={save.errors} />
      <div className="mx-row"><Button variant="primary" disabled={save.busy} onClick={() => void save.run(() => removeStockLoss(ctx.storeId, row.id!), () => { ctx.changed(`"${row.name}" removed.`); onGone(); })}>{save.busy ? "Removing…" : "Remove it"}</Button><Button variant="ghost" onClick={() => setAsking(false)}>Keep it</Button></div>
    </div>
  );
}
