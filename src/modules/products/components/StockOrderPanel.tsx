"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Button, EmptyState, LoadingState } from "@/shared/design-system";
import { FormErrors } from "@/modules/settings/components/form-kit";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { VAT_FLAG } from "@/modules/shell/route-map";
import { PurchaseVat } from "@/modules/vat/VatQuestions";
import { storeToday } from "@/shared/lib/store-time";
import { getBuyingPlan, getPurchase, getSuppliers, setPurchaseNotes, type Purchase } from "../buying-plan.api";
import { blankDraft, blankLine, draftFromPurchase, planChoices, refusedText, withStatus } from "../buying-plan.model";
import type { PanelHandle } from "./BuyingPlan";
import { CostsForm } from "./CostsForm";
import { PaymentsForm } from "./PaymentsForm";
import { PurchaseForm } from "./PurchaseForm";
import { PurchaseRow } from "./PurchasesCard";
import { useRead } from "./useRead";
import "./buying-plan.css";

/** What the form needs to choose from. A list that cannot be read leaves typing an item, which always works. */
function useChoices(storeId: string, demo: boolean) {
  const plan = useRead(useCallback(() => getBuyingPlan(storeId, 30, demo), [storeId, demo]), 0, "");
  const suppliers = useRead(useCallback(() => getSuppliers(storeId, demo), [storeId, demo]), 0, "");
  return { choices: useMemo(() => (plan.data ? planChoices(plan.data) : []), [plan.data]), currency: plan.data?.currency, suppliers: suppliers.data?.suppliers ?? null };
}
const plain = (close: () => void): PanelHandle => ({ dirty: () => undefined, saving: () => undefined, saved: () => undefined, close });

/** Changes the details in place, also after the order is received. */
function Details({ storeId, p, onSaved }: { storeId: string; p: Purchase; onSaved: (p: Purchase) => void }) {
  const [text, setText] = useState<string | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  if (text === null) return <div><Button variant="ghost" onClick={() => setText(p.notes ?? "")}>{p.notes ? "Change the details" : "Add details"}</Button></div>;
  return (
    <form className="mx-buy-form" aria-label="Details of this stock order" onSubmit={(e) => {
      e.preventDefault(); setBusy(true); setError(null);
      setPurchaseNotes(storeId, p.id, text.trim() || null).then((next) => { setText(null); onSaved(next); }, (x: unknown) => setError(refusedText(x))).finally(() => setBusy(false));
    }}>
      <label className="mx-field"><span>Details</span><textarea rows={3} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} /></label>
      <FormErrors errors={error ? [error] : []} />
      <div className="mx-row"><Button variant="primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save details"}</Button><Button variant="ghost" onClick={() => setText(null)}>Cancel</Button></div>
    </form>
  );
}

/** One stock order: its items, its payments and its next step, each saved on its own. */
export function StockOrderPanel({ storeId, id, demo, canEdit, timeZone, onChanged }: { storeId: string; id: string; demo: boolean; canEdit: boolean; timeZone: string; onChanged: () => void }) {
  const [version, setVersion] = useState(0), [form, setForm] = useState<"edit" | "payments" | "costs" | null>(null);
  const read = useRead(useCallback(() => getPurchase(storeId, id, demo), [storeId, id, demo]), version, "Could not load this stock order.");
  const now = useCallback(() => storeToday(timeZone), [timeZone]), lists = useChoices(storeId, demo), p = read.data;
  const { update } = read, vatOn = useStoreFlag(VAT_FLAG);
  const saved = useCallback((next: Purchase) => { update(() => next); onChanged(); }, [update, onChanged]);
  const again = useCallback(() => { setVersion((v) => v + 1); onChanged(); }, [onChanged]);
  if (!p) return read.error || read.missing ? <EmptyState title="Could not load this stock order" description={read.error ?? "Try again in a moment."} action={<Button onClick={read.retry}>Try again</Button>} /> : <LoadingState lines={5} />;
  const back = () => setForm(null);
  return (
    <div className="mx-stack mx-buy" data-testid="stock-order">
      {form === "edit" ? <PurchaseForm storeId={storeId} currency={p.currency} initial={draftFromPurchase(p)} purchase={p} suppliers={lists.suppliers} choices={lists.choices} now={now} panel={plain(back)} onSaved={saved} onUnsure={again} onKeep={() => undefined} />
        : form === "payments" ? <PaymentsForm storeId={storeId} purchase={p} panel={plain(back)} onSaved={saved} onUnsure={again} />
        : form === "costs" ? <CostsForm storeId={storeId} purchase={p} panel={plain(back)} onSaved={saved} onUnsure={again} />
        : <>
          <ul className="mx-plain mx-buy-list"><PurchaseRow inPanel purchase={p} reading={read.busy} storeId={storeId} demo={demo} canEdit={canEdit} today={now()} now={now} onSaved={saved} onUnsure={again} onEdit={() => setForm("edit")} onPayments={() => setForm("payments")} onCosts={() => setForm("costs")} formOpen={() => false} /></ul>
          {canEdit && !demo ? <Details storeId={storeId} p={p} onSaved={saved} /> : null}
          {canEdit && !demo && vatOn && p.status === "RECEIVED" ? <PurchaseVat key={String(p.vatAmount)} storeId={storeId} id={p.id} currency={p.currency} vatAmount={p.vatAmount ?? null} onSaved={again} /> : null}
        </>}
      {form && !demo ? <div><Button variant="ghost" onClick={back}>Back to the order</Button></div> : null}
    </div>
  );
}

/** A new stock order from nothing: 60 jeans bought, here and paid is one form. */
export function NewStockOrder({ storeId, currency, timeZone, onSaved, onClose }: { storeId: string; currency: string; timeZone: string; onSaved: () => void; onClose: () => void }) {
  const now = useCallback(() => storeToday(timeZone), [timeZone]), lists = useChoices(storeId, false), request = useRef(crypto.randomUUID());
  const [initial] = useState(() => ({ ...withStatus(blankDraft(storeToday(timeZone)), "ORDERED", storeToday(timeZone)), lines: [blankLine()] }));
  return <div className="mx-buy"><PurchaseForm storeId={storeId} currency={lists.currency ?? currency} initial={initial} requestId={request.current} suppliers={lists.suppliers} choices={lists.choices} now={now} panel={plain(onClose)} onSaved={onSaved} onUnsure={onSaved} onKeep={() => undefined} /></div>;
}
