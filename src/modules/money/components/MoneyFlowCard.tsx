"use client";

import Link from "next/link";
import type { FlowStage, MoneyFlow } from "@/modules/business-performance/money-statement.api";
import { Card, Value } from "@/shared/design-system";
import type { Num } from "@/modules/demo-data/types";

/* "Where the money is": Shopify sales, what is left after every cost, what Bosta collected after its fees, and card payments
   after gateway fees, each from its own source on the day that source reports, with no assumed payout delay.
   A source that is not connected says so and links to Integrations, never 0. A partial stage is Unknown with "At least" its known part. */

const SOURCE_NAME: Record<FlowStage["source"], string> = { SHOPIFY: "Shopify", METRICO: "Metrico, from your costs", BOSTA: "Bosta", PAYMENT_GATEWAYS: "Paymob and Kashier" };

const stateOf = (s: { amount: number | null; state: string }): Num => (s.state === "KNOWN" && s.amount !== null ? { kind: "number", value: s.amount } : { kind: "unknown" });

export function MoneyFlowCard({ flow, format }: { flow: MoneyFlow; format: (n: number) => string }) {
  const top = Math.max(1, ...flow.stages.map((s) => Math.abs(s.state === "KNOWN" ? s.amount ?? 0 : s.knownAmount)));
  return (
    <Card title="Where the money is" padded={false} money>
      <div className="mx-table-wrap">
        <table className="mx-table mx-waterfall" data-testid="money-flow">
          <caption className="mx-visually-hidden">Where the money is: Shopify sales, after every cost, what Bosta collected, and card payments received</caption>
          <thead><tr><th scope="col">Stage</th><th scope="col">Share of Shopify sales</th><th scope="col" data-align="end">Amount</th><th scope="col">Source</th></tr></thead>
          <tbody>
            {flow.stages.map((s) => {
              const off = s.state === "NOT_CONNECTED";
              const value = s.state === "KNOWN" ? s.amount ?? 0 : s.knownAmount;
              return (
                <tr key={s.id} data-stage={s.id} data-state={s.state}>
                  <th scope="row">{s.label}</th>
                  <td><span className="mx-wf-track" aria-hidden="true">{off ? null : <span className="mx-wf-bar mx-wf-total" style={{ inlineSize: `${Math.min(100, (Math.max(0, value) / top) * 100)}%` }} />}</span></td>
                  <td data-align="end">
                    {off ? <Link href="/app/integrations" data-testid={`connect-${s.id}`}>Not connected</Link> : <Value state={stateOf(s)} format={format} />}
                    {s.state === "PARTIAL" && s.knownAmount !== 0 ? <small className="mx-at-least" data-testid={`flow-at-least-${s.id}`}>{s.id === "AFTER_COSTS" ? <>{format(s.knownAmount)} with what is known</> : <>At least {format(s.knownAmount)}</>}</small> : null}
                  </td>
                  <td>{SOURCE_NAME[s.source]}{s.notes.length ? <small className="mx-at-least">{s.notes.join(" ")}</small> : null}</td>
                </tr>
              );
            })}
            <tr data-stage="RECEIVED" data-state={flow.received.state}>
              <th scope="row" className="mx-wf-total">Money you received</th>
              <td />
              <td data-align="end" data-testid="money-received">
                {flow.received.state === "NOT_CONNECTED" ? <span className="mx-note">Connect Bosta or a payment gateway</span> : <Value state={stateOf(flow.received)} format={format} />}
                {flow.received.state === "PARTIAL" && flow.received.knownAmount !== 0 ? <small className="mx-at-least">At least {format(flow.received.knownAmount)}</small> : null}
              </td>
              <td>Bosta and card payments that are connected</td>
            </tr>
          </tbody>
        </table>
      </div>
    </Card>
  );
}
