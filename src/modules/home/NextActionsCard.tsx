"use client";

import { useEffect, useState } from "react";
import { Button, Card, EmptyState, LoadingState } from "@/shared/design-system";
import { api } from "@/shared/lib/api";
import { useCanViewMoney } from "@/shared/components/MoneyGate";

/* What to do next (backend advisor/actions): the few things worth doing, ranked, each with why and what is at stake. Money capability only. The server decides everything; this
   only shows it. A part the server could not work out is named in unavailableParts and shown as such, never hidden. */
type Loose = string | number | null | undefined | { label?: string | null; name?: string | null; title?: string | null; amount?: number | null; currency?: string | null; text?: string | null; display?: string | null; /** What is at stake comes as a range with an expected value. */ low?: number | null; high?: number | null; expected?: number | null };
type ActionItem = { rank: number; action: string; subject?: Loose; why?: string | null; valueAtStake?: Loose; source?: string | null };
type ActionsResponse = { items: ActionItem[]; unavailableParts?: (string | { part?: string; reason?: string })[] };

const n0 = (n: number) => Math.round(n).toLocaleString("en-US");
/** HOLD, RECOMMENDATION and the like, as words. Anything that is already a sentence stays as it is. */
const words = (x: string) => (/^[A-Z][A-Z_]*$/.test(x) ? x.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : x);
const textOf = (x: Loose, currency: string): string | null => {
  if (x === null || x === undefined) return null;
  if (typeof x === "string") return x;
  if (typeof x === "number") return `${currency} ${Math.round(x).toLocaleString("en-US")}`;
  if (typeof x.display === "string") return x.display;
  if (typeof x.amount === "number") return `${x.currency ?? currency} ${Math.round(x.amount).toLocaleString("en-US")}`;
  const range = [x.low, x.high].every((n) => typeof n === "number") && x.low !== x.high, amount = x.expected ?? x.low;
  if (range) return `${x.currency ?? currency} ${n0(x.low!)} to ${n0(x.high!)}`;
  if (typeof amount === "number") return `${x.currency ?? currency} ${n0(amount)}`;
  return x.label ?? x.name ?? x.title ?? x.text ?? null;
};
const partText = (p: string | { part?: string; reason?: string }) => (typeof p === "string" ? p : [p.part, p.reason].filter(Boolean).join(": "));

export function NextActionsCard({ storeId, currency, demo = false }: { storeId: string; currency: string; /** Read the server's demo store; if it cannot answer, nothing is drawn. */ demo?: boolean }) {
  const allowed = useCanViewMoney();
  const [data, setData] = useState<ActionsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!allowed) return;
    let off = false;
    api<ActionsResponse>(`/v1/stores/${storeId}/advisor/actions?limit=5`, {}, demo ? { serverDemo: true } : {}).then((d) => { if (!off) { setData(d); setError(null); } }, (e: unknown) => { if (!off) setError(e instanceof Error ? e.message : "Could not load what to do next."); });
    return () => { off = true; };
  }, [storeId, allowed, n, demo]);
  if (!allowed) return null;
  if (demo && (error || !data)) return null;
  return (
    <Card title="What to do next">
      <div data-testid="next-actions">
        {error ? <EmptyState title="Could not load what to do next" description={error} action={<Button onClick={() => setN(n + 1)}>Try again</Button>} />
          : !data ? <LoadingState lines={2} compact />
          : data.items.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>Nothing is waiting for you right now.</p>
          : (
            <ol className="mx-nextlist">
              {data.items.map((i) => {
                const subject = textOf(i.subject, currency), stake = textOf(i.valueAtStake, currency);
                return (
                  <li key={i.rank} data-rank={i.rank}>
                    <strong>{i.rank}. {words(i.action)}</strong>{subject ? <span className="mx-note"> · {subject}</span> : null}
                    {i.why ? <p className="mx-note">{i.why}</p> : null}
                    <p className="mx-note">At stake: {stake ?? <span className="mx-unknown" data-value-state="unknown">Unknown</span>}{i.source ? ` · ${words(i.source)}` : ""}</p>
                  </li>
                );
              })}
            </ol>
          )}
        {data?.unavailableParts?.length ? <p className="mx-note" style={{ margin: "var(--mx-space-3) 0 0" }} data-testid="next-actions-unavailable">Not worked out yet: {data.unavailableParts.map(partText).join("; ")}.</p> : null}
      </div>
    </Card>
  );
}
