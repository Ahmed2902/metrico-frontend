"use client";

import { useEffect, useState } from "react";
import { api } from "@/shared/lib/api";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { readVerdicts, type Verdict } from "@/modules/home/verdicts.model";
import type { Channel } from "@/modules/demo-data/types";

const CHANNEL: Record<string, Channel> = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google", GOOGLE: "google" };
export type CampaignVerdict = { verdict: Verdict; rule: string | null };
export const verdictKey = (channel: Channel, name: string) => `${channel}|${name.trim().toLowerCase()}`;

/** The server's verdict for each campaign, by platform and name. Two campaigns with one name on one platform cannot be told apart, so neither gets a verdict. */
export function verdictsByCampaign(raw: unknown): Map<string, CampaignVerdict> {
  const out = new Map<string, CampaignVerdict>(), twice = new Set<string>();
  for (const v of readVerdicts(raw).items) {
    const channel = v.provider ? CHANNEL[v.provider] : undefined;
    if (!channel || !v.name) continue;
    const key = verdictKey(channel, v.name);
    if (out.has(key)) twice.add(key);
    out.set(key, { verdict: v.verdict, rule: v.rule ?? null });
  }
  for (const key of twice) out.delete(key);
  return out;
}

/** Null while it loads or when the server cannot answer: the table then has no verdict column, and nothing is guessed. */
export function useCampaignVerdicts(storeId: string | undefined, demo = false) {
  const allowed = useCanViewMoney();
  const [data, setData] = useState<Map<string, CampaignVerdict> | null>(null);
  useEffect(() => {
    if (!allowed || !storeId) return;
    let off = false;
    api<unknown>(`/v1/stores/${storeId}/advisor/verdicts?scope=campaigns&limit=50`, {}, demo ? { serverDemo: true } : {}).then((d) => { if (!off) setData(verdictsByCampaign(d)); }, () => { if (!off) setData(null); });
    return () => { off = true; };
  }, [storeId, allowed, demo]);
  return data;
}
