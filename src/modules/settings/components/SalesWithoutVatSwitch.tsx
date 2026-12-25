"use client";

import { useState } from "react";
import { Button, Card } from "@/shared/design-system";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { api } from "@/shared/lib/api";
import { SALES_WITHOUT_TAX_FLAG } from "@/shared/lib/vat";
import { jsonInit } from "@/modules/costs/cost-http";
import "@/modules/expenses/components/expenses.css";
import { can } from "@/modules/team/roles";

/* "Count sales without VAT": the store's switch (backend docs/SALES_WITHOUT_TAX.md). Owners and admins only, the server decides whether it may go on.
   Shown only when the server knows the switch. */
type Unread = { orders: number; unreadOrders: number; days: number };
const put = (storeId: string, enabled: boolean) => api<{ details?: Unread }>(`/v1/stores/${storeId}/feature-flags/${SALES_WITHOUT_TAX_FLAG}`, jsonInit("PUT", { enabled }));
const n = (v: number) => v.toLocaleString("en-US");
/** How many orders still have no VAT read, in words. None reads as none. */
const unreadText = (u: Unread) => (u.unreadOrders === 0 ? `The VAT of all ${n(u.orders)} orders from the last ${u.days} days is read.` : `The VAT of ${n(u.unreadOrders)} of ${n(u.orders)} orders from the last ${u.days} days is not read from Shopify yet. Even one such order makes the sales and net profit of its period Unknown.`);
const detailsOf = (e: unknown): Unread | null => { const d = (e as { details?: Partial<Unread> })?.details; return d && typeof d.orders === "number" && typeof d.unreadOrders === "number" && typeof d.days === "number" ? (d as Unread) : null; };

export function SalesWithoutVatSwitch({ storeId, role }: { storeId: string; role: string | null | undefined }) {
  const flags = useStoreResource<{ flags: Record<string, boolean> }>("/feature-flags").data?.flags;
  const [set, setSet] = useState<boolean | null>(null), [asking, setAsking] = useState(false), [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<{ text: string; unread: Unread | null } | null>(null), [unread, setUnread] = useState<Unread | null>(null);
  if (!flags || !(SALES_WITHOUT_TAX_FLAG in flags) || !can(role, "manageFeatureFlags")) return null;
  const on = set ?? flags[SALES_WITHOUT_TAX_FLAG] === true;
  async function change(enabled: boolean) {
    setBusy(true); setRefused(null);
    try {
      const r = await put(storeId, enabled);
      setSet(enabled); setUnread(enabled ? r.details ?? null : null); setAsking(false);
    } catch (e) {
      const code = (e as { code?: string })?.code, status = (e as { status?: number })?.status;
      setRefused({ text: status === 403 ? "Only owners and admins can change this." : e instanceof Error ? e.message : "Try again in a moment.", unread: code === "ROLLOUT_NOT_READY" ? detailsOf(e) : null });
      setAsking(false);
    } finally { setBusy(false); }
  }
  return (
    <Card title="Count sales without VAT">
      <div className="mx-stack mx-exp" data-testid="vat-switch">
        <p style={{ margin: 0 }}>{on ? "On. Sales and profit leave out the VAT inside your prices." : "Off. Sales and profit include the VAT inside your prices."}</p>
        {asking ? (
          <div className="mx-exp-inline" role="group" aria-label="Before you switch this on">
            <ul className="mx-vat-before">
              <li>Sales and profit get lower by the VAT inside your prices.</li>
              <li>Goals and targets stay as you typed them, so they become harder to reach.</li>
              <li>If you get VAT back on a cost, enter that cost without VAT, or profit looks too low.</li>
              <li>If Metrico has not read the VAT of an order yet, sales and net profit of its period are Unknown until it is read.</li>
            </ul>
            <div className="mx-row"><Button variant="primary" disabled={busy} onClick={() => void change(true)}>{busy ? "Saving…" : "Count sales without VAT"}</Button><Button variant="ghost" onClick={() => setAsking(false)}>Cancel</Button></div>
          </div>
        ) : <div><Button disabled={busy} onClick={() => (on ? void change(false) : setAsking(true))}>{on ? "Switch it off" : "Switch it on…"}</Button></div>}
        <div role="status">
          {unread ? <p style={{ margin: 0 }} data-testid="vat-unread">{unreadText(unread)}</p> : null}
          {refused ? <div data-testid="vat-refused"><p style={{ margin: 0 }}><strong>Not available yet</strong></p><p className="mx-note" style={{ margin: 0 }}>{refused.text}</p>{refused.unread && refused.unread.unreadOrders > 0 ? <p className="mx-note" style={{ margin: 0 }}>{unreadText(refused.unread)}</p> : null}</div> : null}
        </div>
      </div>
    </Card>
  );
}
