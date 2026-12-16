"use client";

import { guardMoney } from "@/shared/lib/money-access";
import { Card, EmptyState } from "@/shared/design-system";
import type { AdsChannel, RoasDriver, RoasDrivers } from "../ads-read.api";

const LABEL: Record<RoasDriver["key"], string> = { cpm: "CPM (cost per 1,000 views)", clickRate: "Click rate", clickToPurchase: "Click to purchase", orderValue: "Order value" };
const x2 = (n: number) => `${n.toFixed(2)}x`;
const money = guardMoney((n: number, cur: string) => `${cur} ${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`);
const pctOf = (n: number) => `${Number((n * 100).toFixed(2))}%`;
const share = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Number(n.toFixed(1)))}%`;

/** The factor's value in words: CPM and order value are money, the rest are rates. */
function valueText(d: RoasDriver, n: number, currency: string): string {
  return d.key === "cpm" || d.key === "orderValue" ? money(n, currency) : pctOf(n);
}

const NOTHING: Record<string, string> = {
  NO_PREVIOUS_SPEND: "There was no spend in the previous period, so there is nothing to compare.",
  NO_CURRENT_SPEND: "There is no spend in this period, so there is nothing to compare.",
  NO_CHANGE: "ROAS did not change, so there is nothing to split.",
};

/* What moved ROAS (AHM-306): each driver's signed share of the change, adding up to 100%. A platform that does not report purchases says Not available from this platform,
   never 0; a period with nothing to compare says so. */
export function RoasDriversView({ result, currency }: { result: RoasDrivers; currency: string }) {
  if (result.status === "NOTHING_TO_COMPARE") return <p className="mx-note" style={{ margin: 0 }} data-testid="roas-drivers-nothing">{NOTHING[result.reason]}</p>;
  if (result.status === "NOT_AVAILABLE") return <p className="mx-note" style={{ margin: 0 }} data-testid="roas-drivers-unavailable">Not available from this platform.</p>;
  const top = Math.max(1, ...result.drivers.map((d) => Math.abs(d.sharePercent)));
  return (
    <div className="mx-stack" data-testid="roas-drivers">
      <p style={{ margin: 0 }}>ROAS went from <strong>{x2(result.roas.previous)}</strong> to <strong>{x2(result.roas.current)}</strong> ({result.roasChange >= 0 ? "+" : "−"}{Math.abs(result.roasChange).toFixed(2)}).</p>
      <ul className="mx-driverbars" aria-label="Share of the ROAS change by driver">
        {result.drivers.map((d) => (
          <li key={d.key} data-driver={d.key} data-share={d.sharePercent} data-biggest={d.key === result.biggest || undefined}>
            <span className="mx-driverbars-top"><span>{LABEL[d.key]}</span><strong>{share(d.sharePercent)}</strong></span>
            <span className="mx-driverbars-track" aria-hidden="true">
              <span className="mx-driverbars-bar" data-sign={d.sharePercent >= 0 ? "up" : "down"} style={{ inlineSize: `${Math.max(2, (Math.abs(d.sharePercent) / top) * 50)}%` }} />
            </span>
            <span className="mx-note">{valueText(d, d.previous, currency)} → {valueText(d, d.current, currency)}{d.key === "cpm" ? " (a higher CPM counts against ROAS)" : ""}</span>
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
          </section>
        ))}
      </div>
    </Card>
  );
}
