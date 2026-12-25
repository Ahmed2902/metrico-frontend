"use client";

import { useState } from "react";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { CASH_FORECAST_FLAG } from "@/modules/shell/route-map";
import { Button, Card } from "@/shared/design-system";
import { FormErrors } from "@/modules/settings/components/form-kit";
import { failureText } from "@/modules/settings/costs-live.model";
import { switchExpenses } from "../expenses.api";

/* The store's own switch for Expenses. Nothing switches it but the person: on from the card, off from the line at the bottom of the tab. */
function useSwitch(storeId: string, done: (message: string) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function change(enabled: boolean, message: string) {
    setBusy(true); setError(null);
    try { await switchExpenses(storeId, enabled); done(message); }
    catch (e) { setError((e as { status?: number })?.status === 403 ? "Only owners and admins can change this." : `Not changed. ${failureText(e)}`); }
    finally { setBusy(false); }
  }
  return { busy, error, setError, change };
}

export function TurnOnExpenses({ storeId, canSwitch, onDone }: { storeId: string; canSwitch: boolean; onDone: (message: string) => void }) {
  const s = useSwitch(storeId, onDone), cashOn = useStoreFlag(CASH_FORECAST_FLAG);
  return (
    <Card title="Record every expense">
      <div className="mx-exp mx-exp-switch" data-testid="expenses-turn-on">
        <p>Add salaries, rent and any other payment, once or repeating, per department. You see what is still to pay each month.</p>
        <p>What you add there counts in your profit{cashOn ? " and your cash forecast" : ""}. The costs you already have stay as they are, and no number changes until you add or change something there.</p>
        {canSwitch ? <div className="mx-row"><Button variant="primary" disabled={s.busy} onClick={() => void s.change(true, "Expenses is on. Add your first expense.")}>{s.busy ? "Turning on…" : "Turn on Expenses"}</Button></div> : <p className="mx-note">An owner or admin can turn this on.</p>}
        <FormErrors errors={s.error ? [s.error] : []} />
      </div>
    </Card>
  );
}

export function TurnOffExpenses({ storeId, onDone }: { storeId: string; onDone: (message: string) => void }) {
  const [asking, setAsking] = useState(false);
  const s = useSwitch(storeId, onDone), cashOn = useStoreFlag(CASH_FORECAST_FLAG);
  return (
    <div className="mx-exp-switch" data-testid="expenses-turn-off">
      {!asking ? <button type="button" className="mx-link-button" onClick={() => setAsking(true)}>Turn off Expenses</button> : (
        <div className="mx-exp-inline" role="group" aria-label="Turn off Expenses">
          <p><strong>Turn off Expenses?</strong></p>
          <p>Nothing is deleted, and you can turn it on again. Until then, the expenses you added here do not count in your profit{cashOn ? " or your cash forecast" : ""}. Older costs you gave a payment day count as they did before.</p>
          <div className="mx-row"><Button autoFocus variant="primary" type="button" onClick={() => { setAsking(false); s.setError(null); }}>Keep it on</Button><Button type="button" disabled={s.busy} onClick={() => void s.change(false, "Expenses is off. Nothing was deleted.")}>{s.busy ? "Turning off…" : "Turn off"}</Button></div>
          <FormErrors errors={s.error ? [s.error] : []} />
        </div>
      )}
    </div>
  );
}
