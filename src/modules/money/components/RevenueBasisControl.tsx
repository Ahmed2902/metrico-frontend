"use client";

import { useId } from "react";
import "./revenue-basis.css";
import { Badge } from "@/shared/design-system";
import type { MoneyData } from "@/modules/demo-data/types";
import { BASIS_LABEL, BASIS_ORDER, askable, deliveredByLabel, paidOutAssumption, pendingLine, type BasisChoice } from "../money-basis.model";

/* "Count revenue when: Ordered, Delivered, Paid out". Ordered counts an order on the day it was placed; Delivered on the day it arrived, so what is still on its way waits.
   Paid out counts delivered orders' money a few days after delivery. It is an assumption, and says so whenever it is chosen. A basis the server says is not available stays disabled, with the server's reason. Every figure under it is the server's. */
export function RevenueBasisControl({ info, value, onChange, format, disabled }: { info: NonNullable<MoneyData["revenueBasis"]>; value: BasisChoice; onChange: (next: BasisChoice) => void; format: (n: number) => string; disabled?: boolean }) {
  const name = useId();
  const fmt = format;
  const pending = info.applied === "DELIVERED" ? pendingLine(info.pendingDelivery, fmt) : null;
  const by = info.applied === "DELIVERED" ? deliveredByLabel(info.deliveredBy) : null;
  const paidOutOff = !info.available.CASH_PAID_OUT;
  const paidOutNote = info.applied === "CASH_PAID_OUT" ? paidOutAssumption(info) : null;
  return (
    <section className="mx-basis" aria-label="Count revenue when" data-testid="revenue-basis" data-applied={info.applied}>
      <fieldset className="mx-basis-fieldset" disabled={disabled}>
        <legend className="mx-basis-legend">Count revenue when</legend>
        <div className="mx-segmented" role="radiogroup" aria-label="Count revenue when">
          {BASIS_ORDER.map((key) => {
            const enabled = info.available[key];
            const checked = key === value;
            return (
              <label key={key} className="mx-segment" data-checked={checked || undefined} data-disabled={!enabled || undefined}>
                <input type="radio" name={name} value={key} checked={checked} disabled={!enabled} aria-describedby={key === "CASH_PAID_OUT" ? `${name}-paid-out` : undefined} onChange={() => { if (askable(key)) onChange(key); }} />
                <span>{BASIS_LABEL[key]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {info.orderDate ? <p className="mx-note" style={{ margin: 0 }} data-testid="basis-sentence">{info.orderDate}</p> : null}
      {paidOutNote ? <p className="mx-note" style={{ margin: 0 }} id={`${name}-paid-out`} data-testid="basis-assumption">{paidOutNote}</p> : paidOutOff ? <p className="mx-note" style={{ margin: 0 }} id={`${name}-paid-out`} data-testid="basis-paid-out-reason">Paid out is not available for this store yet.{info.unavailableReasons.CASH_PAID_OUT ? ` ${info.unavailableReasons.CASH_PAID_OUT}` : ""}</p> : <span id={`${name}-paid-out`} hidden>Counts delivered orders after the payout delay. An assumption, not a confirmed transfer.</span>}
      {info.applied === "DELIVERED" ? (
        <div className="mx-stack" style={{ gap: "var(--mx-space-1)" }} data-testid="pending-delivery">
          {by ? <p className="mx-note" style={{ margin: 0 }}>Delivery is read as <Badge tone={by.tone}>{by.label}</Badge></p> : null}
          {pending ? <p style={{ margin: 0 }} data-testid="pending-delivery-line"><strong>Pending delivery:</strong> {pending.text}{pending.unknownNote ? <> <span className="mx-unknown" data-value-state="unknown">{pending.unknownNote}</span></> : null}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
