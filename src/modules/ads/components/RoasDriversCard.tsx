"use client";

import { guardMoney } from "@/shared/lib/money-access";
import { Card, EmptyState } from "@/shared/design-system";
import type { AdsChannel, RoasDriver, RoasDrivers } from "../ads-read.api";

const LABEL: Record<RoasDriver["key"], string> = { cpm: "CPM (cost per 1,000 views)", clickRate: "Click rate", clickToPurchase: "Click to purchase", orderValue: "Order value", clickToOrder: "Click to order", itemsPerOrder: "Items per order", itemValue: "Value per item", deliveryRate: "Delivered share of order value" };
const x2 = (n: number) => `${n.toFixed(2)}x`;
const money = guardMoney((n: number, cur: string) => `${cur} ${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`);
const pctOf = (n: number) => `${Number((n * 100).toFixed(2))}%`;
const share = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Number(n.toFixed(1)))}%`;

/** The factor's value in words: CPM and order value are money, the rest are rates. */
function valueText(d: RoasDriver, n: number, currency: string): string {
  if (d.key === "itemsPerOrder") return n.toFixed(2);
  return d.key === "cpm" || d.key === "orderValue" || d.key === "itemValue" ? money(n, currency) : pctOf(n);
}

/** What the factor alone would have done to the return, in words. */
function effectText(effect: number): string {
  const n = Math.abs(Number(effect.toFixed(1)));
  return n === 0 ? "on its own this would not have changed the return" : `on its own this would have ${effect > 0 ? "raised" : "cut"} the return by ${n}%`;
}

const NOTHING: Record<string, string> = {
  NO_PREVIOUS_SPEND: "There was no spend in the previous period, so there is nothing to compare.",
  NO_CURRENT_SPEND: "There is no spend in this period, so there is nothing to compare.",
  NO_CHANGE: "ROAS did not change, so there is nothing to split.",
};

const sameText = (r: { current: number; previous: number }) => `Return stayed about the same (${x2(r.previous)} before, ${x2(r.current)} now), so there is nothing to explain.`;

/** Why a split of ROAS on delivered orders is missing. The platform's own split only ever says Not available from this platform. */
const NOT_AVAILABLE: Record<string, string> = {
  NO_CREDITED_ORDERS: "The pixel credited no order to this channel in one of the two periods, so there is nothing to split.",
  NO_DELIVERED_ORDERS: "No credited order was delivered in one of the two periods yet, so there is nothing to split.",
};

/* What moved ROAS (AHM-306): each driver's signed share of the change, adding up to 100%. A platform that does not report purchases says Not available from this platform,
   never 0; a period with nothing to compare says so. */
export function RoasDriversView({ result, currency }: { result: RoasDrivers; currency: string }) {
  if (result.status === "NOTHING_TO_COMPARE") return <p className="mx-note" style={{ margin: 0 }} data-testid="roas-drivers-nothing">{result.reason === "NO_CHANGE" && result.roas ? sameText(result.roas) : NOTHING[result.reason]}</p>;
  if (result.status === "NOT_AVAILABLE") return <p className="mx-note" style={{ margin: 0 }} data-testid="roas-drivers-unavailable">{NOT_AVAILABLE[result.reason] ?? "Not available from this platform."}</p>;
  const main = result.drivers.find((d) => d.key === result.biggest);
  // Shares of the change can pass 100% when factors pull against each other, so what each one did on its own is shown where the server sends it.
  const alone = result.drivers.every((d) => typeof d.effectPercent === "number");
  const sizeOf = (d: RoasDriver) => (alone ? d.effectPercent! : d.sharePercent);
  const top = Math.max(1, ...result.drivers.map((d) => Math.abs(sizeOf(d))));
  return (
    <div className="mx-stack" data-testid="roas-drivers">
      <p style={{ margin: 0 }}>ROAS went from <strong>{x2(result.roas.previous)}</strong> to <strong>{x2(result.roas.current)}</strong> ({result.roasChange >= 0 ? "+" : "−"}{Math.abs(result.roasChange).toFixed(2)}).{main ? <span data-testid="roas-main-driver"> Mostly because {LABEL[main.key].replace(/ \(.*\)$/, "").replace(/^(?!CPM)./, (c) => c.toLowerCase())} went {main.current >= main.previous ? "up" : "down"}{alone ? `: ${effectText(main.effectPercent!)}` : ` (${share(main.sharePercent)} of the change)`}.</span> : null}</p>
      <ul className="mx-driverbars" aria-label={alone ? "What each driver did to ROAS on its own" : "Share of the ROAS change by driver"}>
        {result.drivers.map((d) => (
          <li key={d.key} data-driver={d.key} data-share={sizeOf(d)} data-biggest={d.key === result.biggest || undefined}>
            <span className="mx-driverbars-top"><span>{LABEL[d.key]}</span><strong>{share(sizeOf(d))}</strong></span>
            <span className="mx-driverbars-track" aria-hidden="true">
              <span className="mx-driverbars-bar" data-sign={sizeOf(d) >= 0 ? "up" : "down"} data-helped={alone ? sizeOf(d) >= 0 : (d.sharePercent >= 0) === (result.roasChange >= 0)} style={{ inlineSize: sizeOf(d) === 0 ? 0 : `${Math.max(2, (Math.abs(sizeOf(d)) / top) * 50)}%` }} />
            </span>
            <span className="mx-note">{valueText(d, d.previous, currency)} → {valueText(d, d.current, currency)}{alone ? `: ${effectText(d.effectPercent!)}` : ""}{d.key === "cpm" ? " (a higher CPM counts against ROAS)" : ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RoasDriversCard({ channels, currency }: { channels: AdsChannel[]; currency: string }) {
  const rows = channels.filter((c) => c.connected);
  if (rows.length === 0) return null;
  return (
    <Card title="What moved ROAS" money>
      <div className="mx-grid mx-grid-2" data-testid="roas-drivers-card">
        {rows.map((c) => (
          <section key={c.provider} data-provider={c.provider} aria-label={`${c.displayLabel}: what moved ROAS`}>
            <h3 className="mx-section-title">{c.displayLabel}</h3>
            {c.providerReported.roasDrivers ? <RoasDriversView result={c.providerReported.roasDrivers} currency={currency} /> : <EmptyState title="No data to split" description="This platform has no results to compare in these periods." />}
            {c.providerReported.roasDrivers?.status === "OK" ? <p className="mx-note" style={{ margin: "var(--mx-space-2) 0 0" }} data-testid="items-not-available">Items per order: Not available from this platform.</p> : null}
            {c.deliveredRoas !== undefined ? (
              <div className="mx-stack" style={{ marginBlockStart: "var(--mx-space-4)" }} data-testid={`delivered-roas-${c.provider}`}>
                <h4 className="mx-section-title" style={{ margin: 0 }}>ROAS on delivered orders</h4>
                {c.deliveredRoas ? <><RoasDriversView result={c.deliveredRoas.drivers} currency={currency} /><p className="mx-note" style={{ margin: 0 }}>{c.deliveredRoas.note}</p></>
                  : <p className="mx-note" style={{ margin: 0 }}>{c.comparison?.delivered.state === "NO_COURIER" ? "Connect a courier to see this." : "There is nothing to compare in these periods."}</p>}
              </div>
            ) : null}
          </section>
        ))}
      </div>
    </Card>
  );
}
