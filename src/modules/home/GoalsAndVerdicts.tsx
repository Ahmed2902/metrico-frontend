"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/shared/design-system";
import { api } from "@/shared/lib/api";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { guardMoney } from "@/shared/lib/money-access";
import { getMonthPace } from "./pace-health.api";
import type { MonthPace } from "./pace-health.api";
import "./goals-verdicts.css";

/* Two small cards from the advisor, both money-gated: which campaigns to act on (the server's verdict and the rule behind it), and how the month is pacing against the sales target. The server decides
   everything; a missing target is a prompt to set one in Brain, not a 0. In the demo the same cards read the server's demo store and draw nothing if it cannot answer. */
import type { Verdict } from "./verdicts.model";
import { readVerdicts } from "./verdicts.model";
import type { VerdictItem } from "./verdicts.model";

const PROVIDER: Record<string, string> = { META: "Meta", TIKTOK: "TikTok", GOOGLE_ADS: "Google Ads", GOOGLE: "Google Ads" };
const VERDICT: Record<Verdict, { text: string; tone: "success" | "danger" | "neutral" | "warning" | "info" }> = {
  SCALE: { text: "Scale", tone: "success" }, CUT: { text: "Cut", tone: "danger" }, KEEP: { text: "Keep", tone: "neutral" },
  LEARNING: { text: "Still learning", tone: "info" }, NEEDS_TARGET: { text: "Needs a target", tone: "warning" }, UNKNOWN: { text: "Unknown", tone: "neutral" },
};
const label = (k: string) => k.replace(/([A-Z])/g, " $1").replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()).replace(/\broas\b/i, "ROAS");
const shown = (v: unknown): string | null => (typeof v === "number" && Number.isFinite(v) ? String(Number(v.toFixed(2))) : typeof v === "string" && v.length < 40 ? v : null);

export function CampaignsToActOnCard({ storeId, demo = false }: { storeId: string; demo?: boolean }) {
  const allowed = useCanViewMoney();
  const [data, setData] = useState<ReturnType<typeof readVerdicts> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!allowed) return;
    let off = false;
    api<unknown>(`/v1/stores/${storeId}/advisor/verdicts?scope=campaigns&limit=5`, {}, demo ? { serverDemo: true } : {}).then((d) => { if (!off) { setData(readVerdicts(d)); setError(null); } }, (e: unknown) => { if (!off) setError(e instanceof Error ? e.message : "Could not load campaign verdicts."); });
    return () => { off = true; };
  }, [storeId, allowed, n, demo]);
  if (!allowed) return null;
  if (demo && (error || !data)) return null;
  return (
    <Card title="Campaigns to act on" money>
      <div data-testid="campaign-verdicts">
        {error ? <EmptyState title="Could not load campaign verdicts" description={error} action={<Button onClick={() => setN(n + 1)}>Try again</Button>} />
          : !data ? <p className="mx-note">Loading…</p>
          : data.items.length === 0 ? <p className="mx-note" style={{ margin: 0 }} data-testid="verdicts-empty">{data.unavailableReason ? `Campaign verdicts could not be worked out: ${data.unavailableReason}` : "No campaign has a verdict yet. Verdicts appear once a connected ad account has campaigns with spend."}</p>
          : (
            <ul className="mx-plain mx-verdicts">
              {data.items.map((v, i) => {
                const meta = VERDICT[v.verdict] ?? VERDICT.UNKNOWN;
                const facts = Object.entries(v.numbers ?? {}).map(([k, x]) => [label(k), shown(x)] as const).filter((f): f is readonly [string, string] => f[1] !== null).slice(0, 3);
                return (
                  <li key={`${v.provider}-${v.name}-${i}`} data-verdict={v.verdict}>
                    <span className="mx-verdict-head"><Badge tone={meta.tone}>{meta.text}</Badge> <strong>{v.name ?? "A campaign"}</strong> <span className="mx-note">{v.provider ? PROVIDER[v.provider] ?? v.provider : ""}</span></span>
                    {v.rule ? <span className="mx-note">{v.rule}</span> : null}
                    {facts.length ? <span className="mx-note">{facts.map(([k, x]) => `${k} ${x}`).join(" · ")}</span> : null}
                    {v.verdict === "NEEDS_TARGET" ? <Link className="mx-card-link" href="/app/brain" data-testid="verdict-set-target">Set a target in Brain</Link> : null}
                  </li>
                );
              })}
            </ul>
          )}
      </div>
    </Card>
  );
}

const STATUS = { ON_PACE: { text: "On pace", tone: "neutral" as const }, AHEAD: { text: "Ahead", tone: "success" as const }, BEHIND: { text: "Behind", tone: "danger" as const } };

export function GoalProgressCard({ storeId, demo = false }: { storeId: string; /** Read the server's demo store; if it cannot answer, nothing is drawn. */ demo?: boolean }) {
  const allowed = useCanViewMoney();
  const [data, setData] = useState<MonthPace | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!allowed) return;
    let off = false;
    getMonthPace(storeId, demo).then((d) => { if (!off) { setData(d); setError(null); } }, (e: unknown) => { if (!off) setError(e instanceof Error ? e.message : "Could not load goal progress."); });
    return () => { off = true; };
  }, [storeId, allowed, n, demo]);
  if (!allowed) return null;
  if (demo && (error || !data)) return null;
  const cur = data && data.state === "PROJECTED" ? data.currency : "";
  const money = guardMoney((x: number) => `${cur} ${Math.round(x).toLocaleString("en-US")}`);
  const t = data && data.state === "PROJECTED" ? data.target : null;
  const projected = data && data.state === "PROJECTED" ? data.sales.projected : null;
  const pct = t && t.target && projected !== null ? (projected / t.target) * 100 : null;
  return (
    <Card title="Goal progress" money>
      <div data-testid="goal-progress">
        {error ? <EmptyState title="Could not load goal progress" description={error} action={<Button onClick={() => setN(n + 1)}>Try again</Button>} />
          : !data ? <p className="mx-note">Loading…</p>
          : data.state === "TOO_EARLY" ? <p className="mx-note" style={{ margin: 0 }}>{data.reason}</p>
          : !t || t.target === null ? (
            <p style={{ margin: 0 }} data-testid="goal-no-target">No sales target is set. <Link className="mx-card-link" href="/app/brain">Set a monthly revenue target in Brain</Link> to see how the month is going.</p>
          ) : (
            <div className="mx-goal">
              <p className="mx-goal-head">{pct !== null ? <strong>{Math.round(pct)}%</strong> : <span className="mx-unknown" data-value-state="unknown">Unknown</span>} <Badge tone={STATUS[t.status].tone}>{STATUS[t.status].text}</Badge></p>
              {pct !== null ? (
                <div className="mx-goal-track" role="progressbar" aria-label="Projected sales against the monthly target" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(pct))} data-status={t.status}><span style={{ inlineSize: `${Math.min(100, pct)}%` }} /></div>
              ) : null}
              <p className="mx-note" style={{ margin: 0 }}><span data-testid="goal-line">{projected === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : money(projected)} projected against a target of {money(t.target)}</span>{pct !== null && t.gap !== null && t.status !== "ON_PACE" ? `, ${money(Math.abs(t.gap))} ${t.status === "AHEAD" ? "over" : "short"}` : ""}. This is a projection, not a result.</p>
              <dl className="mx-tiles">
                <div><dt>Sold so far</dt><dd>{data.sales.actual === null ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : money(data.sales.actual)}</dd></div>
                <div><dt>Days left</dt><dd>{data.daysLeft}</dd></div>
              </dl>
            </div>
          )}
      </div>
    </Card>
  );
}
