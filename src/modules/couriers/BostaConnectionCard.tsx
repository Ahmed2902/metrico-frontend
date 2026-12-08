"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, ChannelMark } from "@/shared/design-system";
import { useSession } from "@/modules/session/SessionProvider";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { ApiRequestError } from "@/shared/lib/api-core";
import { relativeTime } from "@/shared/lib/format";
import { formatStoreDate } from "@/shared/lib/store-time";
import { connectBosta, disconnectBosta, getBostaStatus, rotateBostaWebhook, startBostaHistoryImport, syncBosta, type BostaSyncResult, type BostaWebhookSecret } from "./bosta.api";
import { DEFAULT_MONTHS, MONTH_CHOICES, describeImport } from "./bosta-history.model";

const STATUS_LABEL = { NOT_CONNECTED: "Not connected", ACTIVE: "Connected", REAUTH_REQUIRED: "Reconnect needed", DISCONNECTED: "Disconnected" } as const;
const STATUS_TONE = { NOT_CONNECTED: "neutral", ACTIVE: "success", REAUTH_REQUIRED: "warning", DISCONNECTED: "neutral" } as const;

/** The server's messages are written for merchants, so they are shown as they are. */
function safeMessage(error: unknown, fallback: string) {
  if (error instanceof ApiRequestError) {
    if (error.status === 429) return "Too many sync requests. Bosta syncs are limited to 6 per hour. Try again later.";
    return error.message || fallback;
  }
  return fallback;
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mx-bosta-field">
      <span className="mx-note">{label}</span>
      <div className="mx-row">
        <input className="mx-link-input" readOnly value={value} aria-label={label} onFocus={(e) => e.currentTarget.select()} />
        <Button onClick={() => { void navigator.clipboard?.writeText(value).catch(() => undefined); setCopied(true); window.setTimeout(() => setCopied(false), 2000); }} aria-label={`Copy ${label.toLowerCase()}`}>{copied ? "Copied" : "Copy"}</Button>
      </div>
    </div>
  );
}

/** Shown once, right after connecting or rotating. The value lives only in this component's state and is dropped when dismissed. */
function WebhookOnce({ webhook, title, onDone }: { webhook: BostaWebhookSecret; title: string; onDone: () => void }) {
  return (
    <div className="mx-bosta-once" role="region" aria-label={title} data-testid="bosta-webhook-once">
      <strong>{title}</strong>
      <p className="mx-note">Metrico cannot add this to Bosta for you. In Bosta, open the webhook settings and paste these three values. The header value is shown only now: copy it before you continue.</p>
      <CopyField label="Webhook URL" value={webhook.url} />
      <CopyField label="Header name" value={webhook.headerName} />
      <CopyField label="Header value" value={webhook.headerValue} />
      <Button variant="primary" onClick={onDone}>I have added it to Bosta</Button>
    </div>
  );
}

const NO_COURIER_NOTE = "Without a courier, delivery numbers stay Assumed: Metrico counts an order from its Shopify date and cannot say whether it was delivered or returned. Delivery rate, returns, delivery time and cash at risk are Unknown until a courier is connected.";

export function BostaConnectionCard() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const status = useApiResource(storeId ? `bosta-status:${storeId}` : null, () => getBostaStatus(storeId!));
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState<"connect" | "sync" | "rotate" | "disconnect" | "import" | null>(null);
  const [months, setMonths] = useState<number>(DEFAULT_MONTHS);
  const timeZone = store?.ianaTimezone ?? "UTC";
  const importLive = describeImport(status.data?.historyImport, () => "")?.live ?? false;
  // While an import is running or waiting, progress is read again every half minute. Nothing else polls.
  useEffect(() => {
    if (!importLive) return;
    const t = window.setInterval(() => void status.reload(), 30_000);
    return () => window.clearInterval(t);
  }, [importLive]); // eslint-disable-line react-hooks/exhaustive-deps
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [once, setOnce] = useState<{ webhook: BostaWebhookSecret; title: string } | null>(null);
  const [sync, setSync] = useState<BostaSyncResult | null>(null);
  const [confirm, setConfirm] = useState<"disconnect" | "rotate" | null>(null);

  // The card is always shown, so the courier is never hidden: loading, not turned on for this store, a read error and the connect form are all states of it.
  const title = <span className="mx-pcell"><ChannelMark channel="bosta" size={26} />Bosta courier</span>;
  if (!storeId) return null;
  if (status.loading && !status.data) {
    return <section className="mx-connections-preview" id="bosta" aria-label="Bosta connection" data-testid="bosta-card"><Card title={title}><p className="mx-note" role="status" style={{ margin: 0 }}>Checking your Bosta connection…</p></Card></section>;
  }
  if (!status.data && (status.errorCode === "NOT_ENABLED" || status.errorCode === "NOT_FOUND")) {
    return (
      <section className="mx-connections-preview" id="bosta" aria-label="Bosta connection" data-testid="bosta-card">
        <Card title={title} actions={<Badge tone="neutral">Not available yet</Badge>}>
          <div className="mx-stack" data-testid="bosta-not-enabled">
            <p style={{ margin: 0 }}><strong>Bosta is not turned on for this store yet.</strong></p>
            <p className="mx-note" style={{ margin: 0 }}>{NO_COURIER_NOTE}</p>
          </div>
        </Card>
      </section>
    );
  }
  if (status.error && !status.data) {
    return (
      <section className="mx-connections-preview" id="bosta" aria-label="Bosta connection" data-testid="bosta-card">
        <Card title={title}><p className="mx-note" role="alert">{status.error}</p><Button onClick={() => void status.reload()}>Try again</Button></Card>
      </section>
    );
  }
  const s = status.data;
  if (!s) return null;
  const connected = s.status === "ACTIVE";
  const needsKey = s.status === "NOT_CONNECTED" || s.status === "DISCONNECTED" || s.status === "REAUTH_REQUIRED";

  async function submitKey(event: React.FormEvent) {
    event.preventDefault();
    const key = apiKey.trim();
    if (!key || busy || !canManage) return;
    setBusy("connect");
    setError(null);
    setNotice(null);
    try {
      const result = await connectBosta(storeId!, key);
      setApiKey(""); // The key is cleared as soon as it is saved. It was never stored anywhere in the browser.
      setOnce({ webhook: result.webhook, title: "Add the webhook in Bosta" });
      setNotice("Bosta is connected.");
      await status.reload();
    } catch (e) {
      setError(safeMessage(e, "Bosta could not be connected. Check the key and try again."));
    } finally {
      setBusy(null);
    }
  }

  async function runSync() {
    if (busy) return;
    setBusy("sync");
    setError(null);
    try {
      setSync(await syncBosta(storeId!));
      await status.reload();
    } catch (e) {
      setError(safeMessage(e, "Bosta could not be synced."));
    } finally {
      setBusy(null);
    }
  }

  async function runImport(chosen?: number) {
    if (busy) return;
    setBusy("import");
    setError(null);
    try {
      await startBostaHistoryImport(storeId!, chosen);
      await status.reload();
    } catch (e) {
      setError(safeMessage(e, "The import could not be started."));
    } finally {
      setBusy(null);
    }
  }

  async function rotate() {
    if (busy) return;
    setBusy("rotate");
    setError(null);
    setConfirm(null);
    try {
      const result = await rotateBostaWebhook(storeId!);
      setOnce({ webhook: result.webhook, title: "New webhook secret" });
    } catch (e) {
      setError(safeMessage(e, "The webhook secret could not be changed."));
    } finally {
      setBusy(null);
    }
  }

  async function disconnect() {
    if (busy) return;
    setBusy("disconnect");
    setError(null);
    setConfirm(null);
    try {
      await disconnectBosta(storeId!);
      setOnce(null);
      setSync(null);
      setNotice("Bosta is disconnected. Delivery numbers go back to Assumed until you reconnect.");
      await status.reload();
    } catch (e) {
      setError(safeMessage(e, "Bosta could not be disconnected."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mx-connections-preview" id="bosta" aria-label="Bosta connection" data-testid="bosta-card">
      <Card
        title={title}
        actions={<span className="mx-inline-status"><Badge tone={STATUS_TONE[s.status]}>{STATUS_LABEL[s.status]}</Badge>{s.verification === "UNVERIFIED" ? <Badge tone="warning">Unverified</Badge> : <Badge tone="success">Verified</Badge>}</span>}
      >
        <div className="mx-stack">
          {!connected ? <p className="mx-note" data-testid="bosta-no-courier">{NO_COURIER_NOTE}</p> : null}
          {s.verification === "UNVERIFIED" ? <p className="mx-note" data-testid="bosta-unverified">Unverified: this connection has been tested with mock data only. It stays Unverified until a real Bosta account has been used with it.</p> : null}
          <p className="mx-note">Metrico never asks for your Bosta email or password. It only needs a key with <strong>Read Only</strong> permission, so it can read your shipments and never change them.</p>

          {error ? <p className="mx-form-errors" role="alert">{error}</p> : null}
          {notice ? <p className="mx-note" role="status">{notice}</p> : null}
          {once ? <WebhookOnce webhook={once.webhook} title={once.title} onDone={() => setOnce(null)} /> : null}

          {needsKey ? (
            <>
              {s.status === "REAUTH_REQUIRED" ? <p className="mx-note" role="alert"><strong>Bosta stopped accepting the saved key.</strong> Create a new Read Only key in Bosta and reconnect below.</p> : null}
              <ol className="mx-bosta-steps">
                <li>In Bosta, open <strong>Settings</strong>, then the <strong>API Integration</strong> tab.</li>
                <li>Click <strong>Request OTP</strong> and enter the code Bosta sends to your phone.</li>
                <li>Click <strong>Create API key</strong>, give it a name, set the permission to <strong>Read Only</strong>, then click <strong>Create</strong>.</li>
                <li>Copy the key before you click <strong>Done</strong>: Bosta shows it only once.</li>
                <li>Paste it below and click <strong>{s.status === "REAUTH_REQUIRED" ? "Reconnect" : "Connect"}</strong>.</li>
                <li>Then copy the webhook URL and header name and value we show you into Bosta&apos;s webhook settings. Metrico cannot do this step for you.</li>
              </ol>
              {canManage ? (
                <form className="mx-row" onSubmit={(e) => void submitKey(e)} autoComplete="off">
                  <label className="mx-filter-field">
                    <span>Bosta API key (Read Only)</span>
                    <input type="password" name="bosta-api-key" aria-label="Bosta API key" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
                  </label>
                  <Button variant="primary" type="submit" disabled={!apiKey.trim() || busy !== null}>{busy === "connect" ? "Connecting…" : s.status === "REAUTH_REQUIRED" ? "Reconnect" : "Connect"}</Button>
                </form>
              ) : <p className="mx-note">Only a store owner or admin can connect Bosta.</p>}
            </>
          ) : null}

          {connected ? (
            <>
              <dl className="mx-finding-meta">
                <div><dt>Connected</dt><dd>{s.connectedAt ? relativeTime(s.connectedAt) : "Just now"}</dd></div>
                <div><dt>Last sync</dt><dd>{s.lastSyncedAt ? relativeTime(s.lastSyncedAt) : "Not synced yet"}</dd></div>
              </dl>
              {s.webhook ? (
                <div className="mx-stack" style={{ gap: "var(--mx-space-2)" }}>
                  <span className="mx-note">Webhook set in Bosta (the secret value is not shown again)</span>
                  <CopyField label="Webhook URL" value={s.webhook.url} />
                  <CopyField label="Header name" value={s.webhook.headerName} />
                </div>
              ) : null}
              {(() => {
                const when = (iso: string, withTime?: boolean) => formatStoreDate(iso, timeZone, withTime ? { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric", year: "numeric" });
                const view = describeImport(s.historyImport, when);
                return (
                  <div className="mx-stack" data-testid="bosta-history-import" data-status={s.historyImport?.status ?? "NONE"} style={{ gap: "var(--mx-space-2)" }}>
                    <strong>Past shipments</strong>
                    {view ? (
                      <div role="status">
                        <Badge tone={view.tone}>{s.historyImport!.status.toLowerCase()}</Badge> <span data-testid="bosta-history-title">{view.title}</span>
                        {view.detail ? <p className="mx-note" style={{ margin: 0 }} data-testid="bosta-history-detail">{view.detail}</p> : null}
                      </div>
                    ) : <p className="mx-note" style={{ margin: 0 }} data-testid="bosta-history-none">No past shipments have been imported yet. Until they are, only shipments Bosta reports from now on appear here.</p>}
                    {canManage && (!view || view.canContinue) ? (
                      <div className="mx-row">
                        {view ? null : (
                          <label className="mx-filter-field"><span>How far back</span>
                            <select aria-label="How far back to import" value={months} onChange={(e) => setMonths(Number(e.target.value))}>{MONTH_CHOICES.map((m) => <option key={m} value={m}>{m === 1 ? "1 month" : `${m} months`}</option>)}</select>
                          </label>
                        )}
                        <Button onClick={() => void runImport(view ? undefined : months)} disabled={busy !== null}>{busy === "import" ? "Starting…" : view ? "Continue" : "Import past shipments"}</Button>
                      </div>
                    ) : null}
                    <p className="mx-note" style={{ margin: 0 }}>Reading past shipments depends on Bosta allowing it for your key. It has not been checked against a real Bosta account yet.</p>
                  </div>
                );
              })()}
              {sync ? <p className="mx-note" role="status" data-testid="bosta-sync-result">Checked {sync.checked} shipments: {sync.updated} updated, {sync.unchanged} unchanged{sync.failed ? `, ${sync.failed} failed` : ""}.{sync.stopped ? " The sync stopped early; run it again later." : ""}</p> : null}
              {canManage ? (
                <div className="mx-row">
                  <Button onClick={() => void runSync()} disabled={busy !== null}>{busy === "sync" ? "Syncing…" : "Sync now"}</Button>
                  {confirm === "rotate" ? (
                    <span className="mx-row" role="group" aria-label="Confirm webhook change">
                      <span className="mx-note">The old webhook secret stops working at once. Change it?</span>
                      <Button variant="primary" onClick={() => void rotate()}>Yes, change it</Button>
                      <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
                    </span>
                  ) : <Button variant="ghost" onClick={() => setConfirm("rotate")} disabled={busy !== null}>Change webhook secret</Button>}
                  {confirm === "disconnect" ? (
                    <span className="mx-row" role="group" aria-label="Confirm disconnect">
                      <span className="mx-note">Delivery numbers go back to Assumed. Disconnect Bosta?</span>
                      <Button variant="primary" onClick={() => void disconnect()}>Yes, disconnect</Button>
                      <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
                    </span>
                  ) : <Button variant="ghost" onClick={() => setConfirm("disconnect")} disabled={busy !== null}>Disconnect</Button>}
                </div>
              ) : <p className="mx-note">Only a store owner or admin can sync or change this connection.</p>}
            </>
          ) : null}
        </div>
      </Card>
    </section>
  );
}
