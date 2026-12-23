"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/shared/design-system";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { getCashForecast, type CashForecast as Forecast } from "../cash-forecast.api";
import { STATE_WORDS, isLow } from "../cash-forecast.model";
import "@/modules/ads/components/ad-funds.css";

/** Home: one line when cash runs low or out. Nothing for any other answer: the tab has the full picture. */
export function CashForecastAlert({ storeId, demo = false, link }: { storeId: string; demo?: boolean; link: string }) {
  const allowed = useCanViewMoney();
  const [data, setData] = useState<Forecast | null>(null);
  useEffect(() => {
    if (!allowed) return;
    let off = false;
    getCashForecast(storeId, demo).then((d) => { if (!off) setData(d); }, () => { if (!off) setData(null); });
    return () => { off = true; };
  }, [storeId, demo, allowed]);
  if (!allowed || !data?.warning || !isLow(data.warning.state)) return null;
  const { state, message } = data.warning;
  return (
    <section aria-label="Cash is running low" className="mx-stack mx-funds-alerts" data-testid="cash-alert">
      <div role="alert" className="mx-card mx-funds-alert" data-state={state}>
        <Badge tone={STATE_WORDS[state].tone}>{state === "BELOW_ZERO" ? "Cash runs out" : "Cash runs low"}</Badge>
        <p>{message}</p>
        <Link className="mx-card-link" href={link}>Open Cash forecast</Link>
      </div>
    </section>
  );
}
