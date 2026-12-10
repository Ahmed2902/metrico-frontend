"use client";

import { useEffect, useState } from "react";
import { Badge, Button } from "@/shared/design-system";
import { getCampaignFunnel, type CampaignFunnel } from "../campaign-funnel.api";
import { getCampaignRetention, type CampaignRetentionRead } from "../campaign-retention.api";
import { chainFor, chainHeadline, funnelReason, horizonRows, retentionFor, stepViews, MIN_CAMPAIGN_CUSTOMERS } from "../campaign-funnel.model";
import { money } from "../ads-read.model";

const isForbidden = (e: unknown) => (e as { status?: number } | null)?.status === 403;
const unknown = (why?: string) => <span className="mx-unknown" data-value-state="unknown" title={why}>Not enough data</span>;

/* Where this campaign loses its shoppers: ad, landing page, cart, checkout, purchase, each against the store's other campaigns. Only the first broken step is named,
   because the steps after it are starved by it. Advice only. */
export function CampaignFunnelCard({ storeId, campaignId }: { storeId: string; campaignId: string }) {
  const [data, setData] = useState<CampaignFunnel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getCampaignFunnel(storeId).then((d) => { if (!cancelled) setData(d); }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not read the funnel."); });
    return () => { cancelled = true; };
  }, [storeId, campaignId, attempt]);

  const chain = data ? chainFor(data, campaignId) : null;
  const reason = data ? funnelReason(data) : null;
  return (
    <section aria-label="Where shoppers drop off" data-testid="campaign-funnel" data-state={error ? "error" : data?.state ?? "loading"}>
      <h3 className="mx-section-title">Where shoppers drop off</h3>
      {error ? <p role="alert" className="mx-note" style={{ margin: 0 }}>{error} <Button variant="ghost" onClick={() => setAttempt(attempt + 1)}>Try again</Button></p>
        : !data ? <p className="mx-note" style={{ margin: 0 }}>Loading…</p>
        : reason ? <p className="mx-note" style={{ margin: 0 }} data-testid="campaign-funnel-reason">{reason}</p>
        : !chain ? <p className="mx-note" style={{ margin: 0 }} data-testid="campaign-funnel-none">This campaign has not had enough visits in the last 14 days, or there is no other campaign to compare it with, so its funnel is not judged.</p>
        : (
          <>
            <p style={{ margin: 0 }} data-testid="campaign-funnel-headline"><Badge tone={chain.firstBroken ? "danger" : "success"}>{chain.firstBroken ? "Broken step found" : "No broken step"}</Badge> {chainHeadline(chain)}</p>
            <ol className="mx-plain mx-funnel-chain" aria-label="Funnel steps">
              {stepViews(chain).map((s) => (
                <li key={s.stage} data-testid={`funnel-step-${s.stage}`} data-status={s.status} data-first-broken={s.broken}>
                  <strong>{s.title}</strong> <Badge tone={s.status === "BROKEN" ? "danger" : s.status === "OK" ? "success" : "neutral"}>{s.broken ? "Broken first" : s.statusLabel}</Badge>
                  {s.status === "UNKNOWN" ? <span className="mx-note"> {unknown()}{s.why ? `: ${s.why}` : ""}</span> : (
                    <span className="mx-note"> {s.rate}{s.reference ? ` against ${s.reference} for your other campaigns` : ""}{s.flow ? ` · ${s.flow}` : ""}</span>
                  )}
                </li>
              ))}
            </ol>
            <p className="mx-note" style={{ margin: 0 }}>Purchase means the pixel saw checkout complete. {data.notes.join(" ")}</p>
          </>
        )}
    </section>
  );
}

/* Do this campaign's customers come back: repeat rate and contribution per customer at 30, 60 and 90 days. A second line beside the first-order numbers, never the headline.
   Money, so a viewer (403) never sees it. */
export function CampaignRetentionCard({ storeId, provider, providerEntityId, currency }: { storeId: string; provider: string; providerEntityId: string; currency: string }) {
  const [data, setData] = useState<CampaignRetentionRead | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getCampaignRetention(storeId).then((d) => { if (!cancelled) setData(d); }).catch((e: unknown) => { if (cancelled) return; if (isForbidden(e)) setHidden(true); else setError(e instanceof Error ? e.message : "Could not read customer retention."); });
    return () => { cancelled = true; };
  }, [storeId, attempt]);
  if (hidden) return null;
  const mine = data ? retentionFor(data, provider, providerEntityId) : null;
  const rows = mine ? horizonRows(mine.points) : [];
  return (
    <section aria-label="Do customers come back" data-testid="campaign-retention" data-state={error ? "error" : data?.state ?? "loading"}>
      <h3 className="mx-section-title">Do its customers come back</h3>
      {error ? <p role="alert" className="mx-note" style={{ margin: 0 }}>{error} <Button variant="ghost" onClick={() => setAttempt(attempt + 1)}>Try again</Button></p>
        : !data ? <p className="mx-note" style={{ margin: 0 }}>Loading…</p>
        : data.state === "NOT_CAPTURED" ? <p className="mx-note" style={{ margin: 0 }} data-testid="campaign-retention-not-captured">Customer identity is off, so Metrico cannot tell which customers come back. Turn on customer identity to see repeat purchases by campaign.</p>
        : !mine ? <p className="mx-note" style={{ margin: 0 }} data-testid="campaign-retention-none">No customer&apos;s first order has been credited to this campaign yet.</p>
        : (
          <>
            <p className="mx-note" style={{ margin: 0 }}>{mine.customers.toLocaleString("en-US")} customers credited to this campaign ({mine.newCustomersLast30Days.toLocaleString("en-US")} new in the last 30 days).</p>
            {rows.length === 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="campaign-retention-small">Fewer than {MIN_CAMPAIGN_CUSTOMERS} of its customers have had time to come back, so nothing is shown yet.</p> : (
              <div className="mx-table-wrap"><table className="mx-table mx-table-numeric" data-testid="campaign-retention-table">
                <caption className="mx-visually-hidden">Repeat purchases by days since the first order</caption>
                <thead><tr><th scope="col">After</th><th scope="col">Customers</th><th scope="col">Came back</th><th scope="col">First order, per customer</th><th scope="col">Repeat orders, per customer</th></tr></thead>
                <tbody>{rows.map((r) => (
                  <tr key={r.days} data-testid={`retention-${r.days}`}><th scope="row">{r.days} days</th><td>{r.customers}</td><td>{r.repeat}</td>
                    <td>{r.firstOrder === null ? unknown() : `${r.partial ? "At least " : ""}${money(r.firstOrder, currency)}`}</td>
                    <td>{r.repeatContribution === null ? unknown() : `${r.partial ? "At least " : ""}${money(r.repeatContribution, currency)}`}</td></tr>
                ))}</tbody>
              </table></div>
            )}
            <p className="mx-note" style={{ margin: 0 }}>Contribution is before fixed costs. Only customers old enough to have lived through each horizon are counted. This sits beside first-order break-even and never replaces it.</p>
          </>
        )}
    </section>
  );
}
