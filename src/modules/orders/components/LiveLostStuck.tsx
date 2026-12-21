"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card, DataTable, EmptyState, LoadingState } from "@/shared/design-system";
import { ExportButtons } from "@/modules/exports/ExportButtons";
import { exportLostStuck } from "@/modules/exports/exports.api";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getLostStuck, type LostStuck, type LostStuckItem } from "../lost-stuck.api";
import { count, money } from "../delivery.model";

const KIND: Record<LostStuckItem["kind"], string> = { LOST_OR_DAMAGED: "Lost or damaged", STUCK: "Stuck" };

/** What is at stake, in words: a known total, or the known part plus the parcels whose cost is Unknown. Never the smaller number on its own. */
export function atStakeText(t: { amountAtStake: number | null; knownAmountAtStake: number; unknownParcels: number; currency: string | null }): string {
  const cur = t.currency ?? "";
  if (t.amountAtStake !== null && t.unknownParcels === 0) return money(t.amountAtStake, cur);
  if (t.unknownParcels > 0 && t.knownAmountAtStake > 0) return `${money(t.knownAmountAtStake, cur)} + ${count(t.unknownParcels)} ${t.unknownParcels === 1 ? "parcel" : "parcels"} with Unknown cost`;
  if (t.unknownParcels > 0) return `Unknown: ${count(t.unknownParcels)} ${t.unknownParcels === 1 ? "parcel has" : "parcels have"} no known cost`;
  return "Nothing at stake";
}

/* Parcels the courier has lost or damaged, or that sit stuck, with what each puts at stake (the cash to collect plus what the product cost). Shown with a courier;
   without one it says Connect a courier. Each row opens its order. The file export holds every row, not just this page. */
export function LiveLostStuck({ storeId, timeZone, onOpenOrder }: { storeId: string; timeZone: string; onOpenOrder: (orderId: string) => void }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<LostStuck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let cancelled = false;
    getLostStuck(storeId, { page, limit: 20 }).then((d) => { if (!cancelled) { setData(d); setError(null); } }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load lost and stuck parcels."); });
    return () => { cancelled = true; };
  }, [storeId, page, n]);
  const actions = data?.courierConnected ? <ExportButtons noun="lost and stuck parcels" base="lost-stuck" run={(format) => exportLostStuck(storeId, format)} /> : undefined;
  return (
    <Card title="Lost and stuck parcels" actions={actions} money padded={false}>
      <div className="mx-stack mx-cohort-note" data-testid="lost-stuck">
        {error ? <EmptyState title="Could not load lost and stuck parcels" description={error} action={<Button onClick={() => setN(n + 1)}>Try again</Button>} />
          : !data ? <LoadingState lines={2} compact />
          : !data.courierConnected ? <EmptyState title="Connect a courier to see this" description={data.note} action={<Link className="mx-card-link" href="/app/integrations#bosta">Open Bosta in Connections</Link>} />
          : (
            <>
              {data.label ? <p className="mx-note" style={{ margin: 0 }} data-testid="lost-stuck-label">{data.label}</p> : null}
              <dl className="mx-finding-meta" data-testid="lost-stuck-totals">
                <div><dt>Parcels</dt><dd>{count(data.totals.parcels)}</dd></div>
                <div><dt>Lost or damaged</dt><dd>{count(data.totals.lostOrDamaged)}</dd></div>
                <div><dt>Stuck</dt><dd>{count(data.totals.stuck)}</dd></div>
                <div><dt>At stake</dt><dd data-testid="lost-stuck-at-stake">{atStakeText(data.totals)}</dd></div>
              </dl>
              {data.coverage?.mayBeIncomplete ? <p className="mx-note" style={{ margin: 0 }}>This list may be incomplete: your courier has not been read for the whole period.</p> : null}
              <DataTable
                caption="Lost and stuck parcels"
                rows={data.items}
                rowKey={(i) => i.shipmentId}
                empty={<EmptyState title="No lost or stuck parcels" description="Nothing is lost, damaged or stuck right now." />}
                columns={[
                  { key: "o", header: "Order", render: (i) => (i.orderId ? <button type="button" className="mx-link-button" onClick={() => onOpenOrder(i.orderId!)}>{i.orderName ?? "Open order"}</button> : <span className="mx-note">Not linked</span>) },
                  { key: "k", header: "Problem", render: (i) => KIND[i.kind] },
                  { key: "t", header: "Tracking", render: (i) => i.trackingNumber ?? "—" },
                  { key: "d", header: "Days stuck", align: "end", render: (i) => (i.daysStuck === null ? "—" : count(i.daysStuck)) },
                  { key: "c", header: "Cash to collect", align: "end", render: (i) => (i.codAmount === null || !i.currency ? "—" : money(i.codAmount, i.currency)) },
                  { key: "p", header: "Product cost", align: "end", render: (i) => (i.productCost === null || !i.currency ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : money(i.productCost, i.currency)) },
                  { key: "a", header: "At stake", align: "end", render: (i) => (i.amountAtStake === null || !i.currency ? <span className="mx-unknown" data-value-state="unknown" data-testid="at-stake-unknown">Unknown</span> : money(i.amountAtStake, i.currency)) },
                  { key: "l", header: "Last event", render: (i) => (i.lastEvent ? `${i.lastEvent.label} · ${formatStoreDate(i.lastEvent.occurredAt, timeZone, { month: "short", day: "numeric" })}` : "—") },
                ]}
              />
              <div className="mx-row mx-pager">
                <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <span className="mx-note" data-testid="lost-stuck-page">Page {page} · {count(data.total)} {data.total === 1 ? "parcel" : "parcels"}</span>
                <Button variant="secondary" disabled={!data.hasMore} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            </>
          )}
      </div>
    </Card>
  );
}
