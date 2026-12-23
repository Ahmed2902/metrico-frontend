"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card } from "@/shared/design-system";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getRefusalRisk, type RefusalRisk } from "../refusal-risk.api";
import "./refusal-risk.css";

export type RiskRead = { data: RefusalRisk | null; failed: boolean; retry: () => void };
export function useRefusalRisk(storeId: string): RiskRead {
  const [data, setData] = useState<RefusalRisk | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let off = false;
    // A server without the read answers 404: the card stays away.
    getRefusalRisk(storeId).then((d) => { if (!off) { setData(d); setFailed(false); } }, (e: unknown) => { if (!off) { setData(null); setFailed((e as { status?: number })?.status !== 404); } });
    return () => { off = true; };
  }, [storeId, attempt]);
  return { data, failed, retry: () => setAttempt((n) => n + 1) };
}

const n0 = (n: number) => n.toLocaleString("en-US");

/** Orders to confirm before they are sent, or why that cannot be said. Metrico does not hold, cancel or message anyone. */
export function RefusalRiskCard({ risk, timeZone, onOpen }: { risk: RiskRead; timeZone: string; onOpen: (id: string) => void }) {
  const { data, failed, retry } = risk;
  if (failed) return <Card title="Confirm before you ship"><p className="mx-note mx-risk-text" role="alert">Could not check the open orders. <Button variant="ghost" onClick={retry}>Try again</Button></p></Card>;
  if (!data) return null;
  const open = data.openCodOrders, noBuyer = data.buyerUnknown ?? 0;
  return (
    <Card title="Confirm before you ship">
      <div className="mx-stack" data-testid="refusal-risk" data-state={data.state}>
        {data.state !== "AVAILABLE" ? (
          <p className="mx-risk-text">{data.note}{data.state === "NEEDS_COURIER" ? <> <Link className="mx-card-link" href="/app/integrations#bosta">Connect a courier</Link></> : null}</p>
        ) : data.orders.length === 0 ? (
          <p className="mx-risk-text">{open === 0 ? "No cash on delivery order is waiting to be sent." : "No open cash on delivery order is from a buyer known to refuse parcels."}</p>
        ) : (
          <>
            <p className="mx-risk-text">These buyers refused parcels from your store before. Call or message them before you send the order.</p>
            <ul className="mx-plain mx-risk">
              {data.orders.map((o) => <li key={o.orderId}><button type="button" className="mx-link-button" onClick={() => onOpen(o.orderId)}>{o.name}</button><span className="mx-note">{formatStoreDate(o.createdAt, timeZone, { month: "short", day: "numeric" })}</span><Badge tone="warning">{o.label}</Badge></li>)}
            </ul>
          </>
        )}
        {data.state === "AVAILABLE" && open ? (
          <p className="mx-note mx-risk-text" data-testid="refusal-risk-scope">
            {n0(open)} open cash on delivery {open === 1 ? "order" : "orders"} checked against the last {n0(data.historyDays)} days.{noBuyer > 0 ? ` ${n0(noBuyer)} could not be checked, because the buyer is not known.` : ""}{data.truncated ? " There are more open orders than could be checked." : ""}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
