"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/shared/design-system";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getAiConnections, revokeAiConnection, type AiConnection, type AiConnections, type Guide } from "./ai-connections.api";
import { GONE_TEXT, LAST_ACTIVE_HELP, READ_ONLY_NOTE, SCOPE_NOTE, START_PROMPT, languageLabel, personText, revokeConfirm, revokedText, scopeText } from "./ai-connections.model";

/* Real AI connections for the store. Setup guides come from the server with the real address filled in. Revoking is never blocked by the plan: it is a
   security action. A revoked client cannot renew; access it already holds ends within the time the server states. */
export function LiveAiConnections({ storeId, timeZone, upgradeHref }: { storeId: string; timeZone: string; upgradeHref: string }) {
  const [data, setData] = useState<AiConnections | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    getAiConnections(storeId).then(setData).catch((e: unknown) => { setData(null); setError(e instanceof Error ? e.message : "Could not load AI connections."); });
  }, [storeId]);
  useEffect(() => { load(); }, [load]);

  const revoke = async (c: AiConnection) => {
    if (!window.confirm(revokeConfirm(c))) return;
    setBusy(c.id); setNotice(null);
    try { const r = await revokeAiConnection(storeId, c.id); setNotice({ tone: "success", text: revokedText(r.accessEndsWithinMinutes, data?.revokeNote) }); }
    catch (e) {
      // 404 is "already gone" (or not yours to see): the list is simply refreshed.
      if ((e as { status?: number })?.status === 404) setNotice({ tone: "success", text: GONE_TEXT });
      else setNotice({ tone: "danger", text: e instanceof Error ? e.message : "Could not revoke the connection." });
    } finally { setBusy(null); load(); }
  };

  if (error) return <div role="alert" data-testid="ai-live-error">{error} <Button variant="ghost" onClick={load}>Try again</Button></div>;
  if (!data) return <p className="mx-note" role="status" data-testid="ai-live-loading">Loading AI connections…</p>;

  return (
    <div className="mx-stack" data-testid="ai-live">
      {!data.access.allowed ? (
        <div role="status" data-testid="ai-not-allowed" className="mx-stack" style={{ padding: "var(--mx-space-3)", border: "1px solid var(--mx-border-strong)", borderRadius: "var(--mx-radius)" }}>
          <strong>AI assistants are not part of your plan</strong>
          <p style={{ margin: 0 }}>{data.access.message ?? "Your plan does not include AI connections."}</p>
          <div><a className="primary-button" href={upgradeHref}>Manage plan in Shopify</a></div>
          <p className="mx-note" style={{ margin: 0 }}>The setup guides stay visible below. You can still revoke any connection that already exists.</p>
        </div>
      ) : null}

      <Card title="Set up your AI client">
        <CopyBox label="Metrico address" value={data.mcpUrl} testId="ai-address" />
        <p className="mx-note">Start any conversation with: “{START_PROMPT}”.</p>
        <div className="mx-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))" }}>
          {data.guides.map((g) => <GuideCard key={g.id} g={g} />)}
        </div>
        <p className="mx-note">{READ_ONLY_NOTE}</p>
      </Card>

      <Card title="Connected AI clients" padded={false}>
        <div style={{ padding: "var(--mx-space-3) var(--mx-space-4)" }}>
          <p className="mx-note" style={{ margin: 0 }} data-testid="ai-scope-note">{SCOPE_NOTE[data.scope]}</p>
          {notice ? <p role={notice.tone === "danger" ? "alert" : "status"} data-testid="ai-notice" style={{ margin: "var(--mx-space-2) 0 0" }}>{notice.text}</p> : null}
        </div>
        {data.connections.length === 0 ? <EmptyState title="No AI clients connected" description="Add one above and it will appear here." /> : (
          <div className="mx-table-wrap">
            <table className="mx-table" data-testid="ai-clients">
              <caption className="mx-table-caption">AI clients connected to this store. {LAST_ACTIVE_HELP}</caption>
              <thead><tr><th scope="col">Client</th><th scope="col">Person</th><th scope="col">Access</th><th scope="col">First connected</th><th scope="col">Last active</th></tr></thead>
              <tbody>
                {data.connections.map((c) => (
                  <tr key={c.id} data-connection={c.id} data-you={c.isYou}>
                    <th scope="row">
                      <div className="mx-stack" style={{ gap: "var(--mx-space-2)" }}>
                        <span>{c.clientName}</span>
                        {c.canRevoke ? <Button onClick={() => void revoke(c)} disabled={busy !== null} aria-label={`Revoke ${c.clientName} for ${c.user.name ?? c.user.email ?? "this person"}`}>Revoke</Button> : null}
                      </div>
                    </th>
                    <td>{personText(c)}{c.isYou ? <> <Badge tone="info">You</Badge></> : null}</td>
                    <td>{scopeText(c.scopes)}</td>
                    <td>{c.firstConnectedAt ? formatStoreDate(c.firstConnectedAt, timeZone) : "Unknown"}</td>
                    <td>{c.lastUsedAt ? formatStoreDate(c.lastUsedAt, timeZone, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "Unknown"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mx-note" style={{ padding: "var(--mx-space-2) var(--mx-space-4)", margin: 0 }} data-testid="ai-revoke-note">{data.revokeNote}</p>
      </Card>
    </div>
  );
}

function GuideCard({ g }: { g: Guide }) {
  return (
    <section className="mx-ai-card" aria-label={g.name} data-client={g.id} style={{ minInlineSize: 0 }}>
      <h3>{g.name}</h3>
      <p className="mx-note" style={{ margin: 0 }}>{g.summary}</p>
      <ol>{g.steps.map((s, i) => <li key={`${i}-${s}`}>{s}</li>)}</ol>
      {g.configs.map((c) => <CopyBox key={`${c.label}-${c.language}`} label={`${g.name}: ${c.label} (${languageLabel(c.language)})`} value={c.content} />)}
      {g.limits.length ? <ul className="mx-plain" aria-label={`Known limits for ${g.name}`}>{g.limits.map((l) => <li key={l} className="mx-note">{l}</li>)}</ul> : null}
    </section>
  );
}

function CopyBox({ label, value, testId }: { label: string; value: string; testId?: string }) {
  const [state, setState] = useState<"yes" | "failed" | null>(null);
  return (
    <div className="mx-stack" style={{ gap: "var(--mx-space-2)" }}>
      <span className="mx-note">{label}</span>
      <pre className="mx-code" tabIndex={0} aria-label={label} data-testid={testId}>{value}</pre>
      <div className="mx-row">
        <Button onClick={() => { navigator.clipboard.writeText(value).then(() => setState("yes"), () => setState("failed")); }} aria-label={`Copy ${label}`}>Copy</Button>
        {state === "yes" ? <span className="mx-note" role="status">Copied</span> : state === "failed" ? <span className="mx-note" role="alert">Could not copy. Select the text above and copy it.</span> : null}
      </div>
    </div>
  );
}
