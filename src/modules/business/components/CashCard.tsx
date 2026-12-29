"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Card, LoadingState, UnknownValue } from "@/shared/design-system";
import { dayText } from "@/modules/business-performance/ad-freshness.model";
import { getCashForecast, type CashForecast } from "../cash-forecast.api";
import { cashAmount, exactAmount, stateWords } from "../cash-forecast.model";

/** On Overview: whether the cash lasts, in one line, with the whole forecast one click away. */
export function CashCard({ storeId, demo, href }: { storeId: string; demo: boolean; href: string }) {
  const [read, setRead] = useState<CashForecast | "failed" | "none" | null>(null);
  useEffect(() => {
    let off = false;
    setRead(null);
    getCashForecast(storeId, demo).then((d) => { if (!off) setRead(d); }, (e: unknown) => { if (!off) setRead((e as { status?: number })?.status === 404 || (e as { code?: string })?.code === "DEMO_UNSUPPORTED_SURFACE" ? "none" : "failed"); });
    return () => { off = true; };
  }, [storeId, demo]);
  if (read === "none") return null;
  const d = read === "failed" ? null : read, words = d ? stateWords(d) : null;
  return (
    <Card title="Cash forecast" money actions={<Link className="mx-card-link" href={href}>Open the forecast</Link>}>
      <div data-testid="cash-card">
        {read === "failed" ? <p className="mx-note">Could not load the forecast. Open it to try again.</p> : !d || !words ? <LoadingState lines={3} compact /> : <>
          <dl className="mx-tiles">
            <div><dt>Cash now</dt><dd>{d.balance ? exactAmount(d.balance.amount, d.currency) : "Not entered yet"}</dd></div>
            <div><dt>Lowest week</dt><dd className={d.lowest && d.lowest.closing < 0 ? "mx-neg" : undefined}>{d.lowest ? cashAmount(d.lowest.closing, d.currency) : <UnknownValue />}</dd>{d.lowest ? <dd className="mx-note">Week of {dayText(d.lowest.week, d.today)}</dd> : null}</div>
          </dl>
          <p><Badge tone={words.tone}>{words.label}</Badge> {d.warning.message}</p>
        </>}
      </div>
    </Card>
  );
}
