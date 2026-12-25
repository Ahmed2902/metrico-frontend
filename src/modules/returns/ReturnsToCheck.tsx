"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { can } from "@/modules/team/roles";
import { exactAmount } from "@/modules/business/cash-forecast.model";
import { ReadError, useRead, useSave } from "@/modules/expenses/components/expense-kit";
import { isMonth, lastDay, monthName } from "@/modules/expenses/expenses.model";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { addReturnCost, getOpenReturns, putReturnInspection, type OpenReturn, type ReturnCondition, type ReturnCostComponent } from "@/modules/costs/returns.api";
import { addOrders, afterText, ANSWERS, buildCost, COST_KINDS, factsText, MAX_REFERENCE, nextPage, shopifyText, type CostDraft } from "./returns.model";
import "@/modules/expenses/components/expenses.css";
import "./returns.css";

const LIMIT = 25;
const blank = (): CostDraft => ({ component: "RETURN_SHIPPING", amount: "", reference: "" });

function CostForm({ storeId, order, locked, track, onSaved, onCancel }: { storeId: string; order: OpenReturn; locked: boolean; track: Track; onSaved: (text: string) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(blank), save = useSave();
  // One id for this form: sent twice, the server still counts the cost once.
  const id = useRef<string>(crypto.randomUUID());
  const set = (change: Partial<CostDraft>) => setDraft((d) => ({ ...d, ...change }));
  async function submit() {
    const built = buildCost(draft, id.current);
    if ("errors" in built) { save.setErrors(built.errors); return; }
    await save.run(() => track(() => addReturnCost(storeId, order.orderId, built.value)), () => onSaved(`${exactAmount(built.value.amount, order.currency)} for "${COST_KINDS.find((k) => k.id === built.value.component)!.label}" is added.`));
  }
  return (
    <form className="mx-exp-inline" aria-label={`Cost of the return of ${order.name}`} onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <div className="mx-exp-two">
        <Field label="What it was for"><select autoFocus value={draft.component} onChange={(e) => set({ component: e.target.value as ReturnCostComponent })}>{COST_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></Field>
        <Field label={`Amount (${order.currency})`}><input inputMode="decimal" value={draft.amount} onChange={(e) => set({ amount: e.target.value })} /></Field>
        <Field label="Where the amount comes from" hint="For example an invoice number or a courier note."><input value={draft.reference} maxLength={MAX_REFERENCE} onChange={(e) => set({ reference: e.target.value })} /></Field>
      </div>
      <p className="mx-note">It lowers the profit of today, the day you confirm it. The cost of the product itself is not part of this.</p>
      <FormErrors errors={save.errors} />
      <div className="mx-row"><Button type="submit" variant="primary" disabled={save.busy || locked}>{save.busy ? "Saving…" : "Add this cost"}</Button><Button variant="ghost" onClick={onCancel}>Cancel</Button></div>
    </form>
  );
}

/** Runs a save. While one runs the list of open orders is moving, so no page of it is asked for, and the other way round. */
type Track = <T>(work: () => Promise<T>) => Promise<T>;
type Done = { answer?: ReturnCondition; costs: string[] };
function ReturnRow({ storeId, order, done, canEdit, locked, track, onDone }: { storeId: string; order: OpenReturn; /** More orders are being read. */ locked: boolean; track: Track; done: Done | undefined; canEdit: boolean; onDone: (d: Done) => void }) {
  const [adding, setAdding] = useState(false), save = useSave(), after = done?.answer ? afterText(done.answer, order) : null;
  const costs = done?.costs ?? [], label = `ret-${order.orderId}`;
  const answer = (id: ReturnCondition) => save.run(() => track(() => putReturnInspection(storeId, order.orderId, { condition: id })), () => onDone({ answer: id, costs }));
  return (
    <li data-order={order.orderId} data-done={done ? "" : undefined}>
      <div className="mx-ret-top">
        <div className="mx-ret-what">
          <h3 id={label}><Link className="mx-card-link" href={`/app/orders?orderId=${encodeURIComponent(order.orderId)}`}>{order.name}</Link></h3>
          <ul>{order.items.map((i, n) => <li key={`${i.sku ?? i.title}-${n}`}>{i.returnedUnits > 1 ? `${i.returnedUnits} × ` : ""}{i.title}{i.sku ? <span className="mx-note"> {i.sku}</span> : null}</li>)}</ul>
          <p className="mx-note">{factsText(order)} {shopifyText(order)}</p>
        </div>
        {canEdit ? (
          <div className="mx-ret-acts">
            <span className="mx-note" id={`${label}-q`}>What happened to {order.returnedUnits === 1 ? "the item" : "the items"}?</span>
            <div className="mx-row" role="group" aria-labelledby={`${label} ${label}-q`}>
              {ANSWERS.map((a) => <Button key={a.id} variant={done?.answer === a.id ? "primary" : "secondary"} aria-pressed={done?.answer === a.id} disabled={save.busy || locked} onClick={() => void answer(a.id)}>{a.label}</Button>)}
            </div>
          </div>
        ) : null}
      </div>
      <div role="status" className="mx-ret-said">
        {done?.answer ? <p>Saved as {done.answer === "LOST" ? "lost" : "back in stock"}. You can still change it here. {after}</p> : null}
        {costs.map((c, n) => <p key={n}>{c}</p>)}
      </div>
      <FormErrors errors={save.errors} />
      {!canEdit ? null : adding ? <CostForm storeId={storeId} order={order} locked={locked} track={track} onCancel={() => setAdding(false)} onSaved={(text) => { setAdding(false); onDone({ ...done, costs: [...costs, text] }); }} />
        : <button type="button" className="mx-link-button" onClick={() => setAdding(true)} aria-label={`${costs.length ? "Add another cost" : "Add what the return cost you"}, ${order.name}`}>{costs.length ? "Add another cost" : "Add what the return cost you (optional)"}</button>}
    </li>
  );
}

/* Finance > Returns: every returned order nobody said anything about. Until one is answered, return losses and net profit of its month are Unknown.
   An answered order stays in view, so a wrong tap can be changed back. */
export function ReturnsToCheck({ storeId, role }: { storeId: string; role: string | null | undefined }) {
  const asked = useSearchParams().get("month"), month = isMonth(asked) ? asked : null;
  const range = month ? { from: `${month}-01`, to: lastDay(month) } : {};
  const first = useRead(() => getOpenReturns(storeId, { ...range, limit: LIMIT }), `${storeId}:${month ?? "all"}`, 0);
  const [list, setList] = useState<{ orders: OpenReturn[]; hasMore: boolean }>({ orders: [], hasMore: false });
  const [done, setDone] = useState<Record<string, Done>>({});
  const [saving, setSaving] = useState(0);
  const track: Track = async (work) => { setSaving((n) => n + 1); try { return await work(); } finally { setSaving((n) => n - 1); } };
  const more = useSave(), canEdit = can(role, "editCosts");
  useEffect(() => { if (first.data) { setList({ orders: first.data.orders, hasMore: first.data.hasMore }); setDone({}); } }, [first.data]);
  const open = list.orders.filter((o) => !done[o.orderId]).length, answered = list.orders.length - open;
  const showMore = () => more.run(() => getOpenReturns(storeId, { ...range, limit: LIMIT, page: nextPage(open, LIMIT) }), (r) => setList((l) => ({ orders: addOrders(l.orders, r.orders), hasMore: r.hasMore })));
  const left = first.data ? Math.max(0, first.data.total - answered) : 0;
  return (
    <div className="mx-stack mx-exp mx-ret" data-testid="returns-to-check" aria-busy={first.loading}>
      <div>
        <p>A customer returned something from these orders. Until you say what happened to it, what the return cost you is not known, and neither is your net profit.</p>
        {canEdit ? null : <p className="mx-note">Only owners and admins can answer.</p>}
      </div>
      {month ? <p className="mx-note" data-testid="returns-month">Orders placed in {monthName(month)}. <Link className="mx-card-link" href="/app/finance?tab=returns">Show every month</Link></p> : null}
      {first.error ? <ReadError what="your returned orders" error={first.error} retry={first.reload} /> : null}
      {!first.data ? (first.error ? null : <Card title="Returned orders"><LoadingState lines={5} /></Card>) : first.data.orders.length === 0 ? (
        <EmptyState title="No return needs an answer" description={month ? `Every returned order of ${monthName(month)} has an answer.` : "When a customer returns something, the order shows here."} />
      ) : (
        <Card title={left === 0 ? "Every return has an answer" : `${left.toLocaleString("en-US")} returned ${left === 1 ? "order needs" : "orders need"} an answer`}>
          <ul className="mx-ret-list">{list.orders.map((o) => <ReturnRow key={o.orderId} storeId={storeId} order={o} canEdit={canEdit} locked={more.busy} track={track} done={done[o.orderId]} onDone={(d) => setDone((all) => ({ ...all, [o.orderId]: d }))} />)}</ul>
          <FormErrors errors={more.errors} />
          {list.hasMore ? <div className="mx-ret-more"><Button disabled={more.busy || saving > 0} onClick={() => void showMore()}>{more.busy ? "Loading…" : "Show more"}</Button></div> : null}
        </Card>
      )}
      <p className="mx-note">Your answer changes the numbers in Metrico only. It does not change your stock in Shopify.</p>
    </div>
  );
}
