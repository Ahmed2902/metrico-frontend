"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Card, ChannelMark, EmptyState, figure } from "@/shared/design-system";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { formatDateTime } from "@/shared/lib/format";
import { getAdFunds, type AdFunds } from "../ad-funds.api";
import { daysText, fundsDetail, fundsFix, needsFunds } from "../ad-funds.model";
import "./ad-funds.css";

const CHANNEL = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;

function useAdFunds(storeId: string, demo: boolean) {
  const allowed = useCanViewMoney();
  const [data, setData] = useState<AdFunds | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!allowed) return;
    let off = false;
    getAdFunds(storeId, demo).then((d) => { if (!off) { setData(d); setError(null); } }, (e: unknown) => {
      // A server that does not have it yet answers 404: the card stays away. On the demo store nothing is said either.
      if (!off) { setData(null); setError(demo || (e as { status?: number })?.status === 404 ? null : e instanceof Error ? e.message : "Could not load the ad balances."); }
    });
    return () => { off = true; };
  }, [storeId, demo, allowed, attempt]);
  return { data, error, retry: () => setAttempt((n) => n + 1) };
}

/** Accounts about to stop, or stopped, because the money ran out. Nothing is drawn when all is well or not known: the Ads page has the full list. */
export function AdFundsAlert({ storeId, demo = false, link }: { storeId: string; demo?: boolean; /** Where the full list is; left out on the Ads page itself. */ link?: string }) {
  const { data } = useAdFunds(storeId, demo);
  const low = data?.accounts.filter(needsFunds) ?? [];
  if (!low.length) return null;
  return (
    <section aria-label="Ad accounts running out of money" className="mx-stack mx-funds-alerts" data-testid="ad-funds-alert">
      {low.map((a) => (
        <div key={a.id} role="alert" className="mx-card mx-funds-alert" data-status={a.status}>
          <ChannelMark channel={CHANNEL[a.provider]} size={28} />
          <p><strong>{a.name}: {a.status === "REACHED" ? "ad money used up" : `${daysText(a).toLowerCase()} of ad spend left`}</strong> <span className="mx-note">{fundsDetail(a)}{a.status === "REACHED" ? "" : "."} {fundsFix(a)}.</span></p>
          {link ? <Link className="mx-card-link" href={link}>Open Ads</Link> : null}
        </div>
      ))}
    </section>
  );
}

/** Every ad account with its days of spend left. An amount the platform does not share says why. */
export function AdFundsCard({ storeId, demo = false }: { storeId: string; demo?: boolean }) {
  const { data, error, retry } = useAdFunds(storeId, demo);
  if (error) return <Card title="Days of ad spend left"><EmptyState title="Could not load the ad balances" description={error} action={<Button onClick={retry}>Try again</Button>} /></Card>;
  if (!data || data.accounts.length === 0) return null;
  const asOf = data.accounts.map((a) => a.asOf).filter((d): d is string => d !== null).sort()[0];
  return (
    <Card title="Days of ad spend left" money>
      <ul className="mx-plain mx-funds" data-testid="ad-funds">
        {data.accounts.map((a) => (
          <li key={a.id} data-status={a.status}>
            <ChannelMark channel={CHANNEL[a.provider]} size={28} />
            <div><strong>{a.name}</strong><span className="mx-note">{fundsDetail(a)}</span>{needsFunds(a) ? <span className="mx-funds-fix">{fundsFix(a)}</span> : null}</div>
            <strong className={a.status === "UNKNOWN" ? "mx-unknown" : undefined} data-value-state={a.status === "UNKNOWN" ? "unknown" : undefined}>{figure(daysText(a))}</strong>
          </li>
        ))}
      </ul>
      <p className="mx-note mx-funds-foot">
        {asOf ? `As of the last sync, ${formatDateTime(asOf)}. ` : ""}You are warned below {data.warningDays} {data.warningDays === 1 ? "day" : "days"}. <Link className="mx-card-link" href="/app/brain#brain-goals">Change this</Link>
      </p>
    </Card>
  );
}
