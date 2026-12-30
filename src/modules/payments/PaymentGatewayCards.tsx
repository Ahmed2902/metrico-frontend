"use client";

import { useState } from "react";
import { Button } from "@/shared/design-system";
import { SourceCard } from "@/modules/connections/SourceCard";
import { CopyField } from "@/modules/connections/CopyField";
import { plainError } from "@/modules/connections/plain-error";
import { useSession } from "@/modules/session/SessionProvider";
import { useDemoShown } from "@/shared/design-system/demo-shown";
import { lockedReason } from "@/modules/team/roles";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { relativeTime } from "@/shared/lib/format";
import { connectPaymentGateway, disconnectPaymentGateway, getPaymentGateways, type GatewayList, type GatewayRow } from "./payment-gateways.api";
import { GatewayFees } from "./GatewayFees";
import { GATEWAY_NAME, gatewayBadge, isConnected, secretReady, webhookInstruction } from "./payment-gateways.model";

/* Paymob and Kashier, beside Bosta in Connections. Hidden only when the list answers 404.
   No money number appears here. The secret is typed into a password field, sent once in the request body and cleared; the webhook address is shown once. */
export function PaymentGatewayCards() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const demo = useDemoShown();
  const list = useApiResource(storeId ? `payment-gateways:${storeId}` : null, () => getPaymentGateways(storeId!));
  // Cards stay mounted while the list is read again (the one-time webhook address lives in a card). With no list yet: nothing while loading, nothing on a 404 (it reads as no data), and one plain line when the read failed.
  if (!storeId || !list.data) {
    if (storeId && list.error && !list.loading) {
      return <section className="mx-source-card" aria-label="Payment gateways" data-testid="payment-gateways-error"><p className="mx-note" role="alert" style={{ margin: 0 }}>We couldn’t check your payment gateways. Try again, or contact support if it keeps happening.</p><div><Button onClick={() => void list.reload()}>Try again</Button></div></section>;
    }
    return null;
  }
  const data: GatewayList = list.data;
  return (
    <>
      {data.gateways.map((g) => <GatewayCard key={g.provider} gateway={g} storeId={storeId} demo={demo} canManage={demo || store?.role === "OWNER" || store?.role === "ADMIN"} onChanged={() => void list.reload()} />)}
    </>
  );
}

function GatewayCard({ gateway, storeId, demo, canManage, onChanged }: { gateway: GatewayRow; storeId: string; /** The controls are shown but none can be used. */ demo: boolean; canManage: boolean; onChanged: () => void }) {
  const name = GATEWAY_NAME[gateway.provider] ?? gateway.provider;
  const connected = isConnected(gateway);
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState<"connect" | "disconnect" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!secretReady(secret) || busy || !canManage) return;
    setBusy("connect"); setError(null); setNotice(null);
    try {
      const result = await connectPaymentGateway(storeId, gateway.provider, secret.trim());
      setSecret(""); // Cleared as soon as it is saved. It was never kept anywhere in the browser.
      setWebhookUrl(result.webhookUrl);
      setNotice(`${name} is connected.`);
      onChanged();
    } catch (e) {
      setError(plainError(e, `${name} could not be connected. Check the ${gateway.secretLabel.toLowerCase()} and try again.`));
    } finally { setBusy(null); }
  }

  async function disconnect() {
    if (busy) return;
    setBusy("disconnect"); setError(null); setConfirm(false);
    try {
      await disconnectPaymentGateway(storeId, gateway.provider);
      setWebhookUrl(null);
      setNotice(`${name} is disconnected.`);
      onChanged();
    } catch (e) {
      setError(plainError(e, `${name} could not be disconnected.`));
    } finally { setBusy(null); }
  }

  const badge = gatewayBadge(gateway.status);
  return (
    <SourceCard id={`payment-gateway-${gateway.provider.toLowerCase()}`} testId={`gateway-${gateway.provider.toLowerCase()}`} channel={gateway.provider.toLowerCase()} logo={gateway.provider in GATEWAY_NAME ? `/brand/providers/${gateway.provider.toLowerCase()}.svg` : undefined} name={name} reads="Payment confirmations the gateway sends to Metrico. No money numbers are shown here." badges={[badge]}
      lastSynced={connected && gateway.connectedAt ? relativeTime(gateway.connectedAt) : undefined} syncLabel="Connected">
      <>
        {error ? <p className="mx-form-errors" role="alert">{error}</p> : null}
        {notice ? <p className="mx-note" role="status">{notice}</p> : null}
        {webhookUrl ? (
          <div className="mx-bosta-once" role="region" aria-label={`Add the webhook in ${name}`} data-testid="gateway-webhook-once">
            <strong>Add the webhook in {name}</strong>
            <p className="mx-note">{webhookInstruction(name)}</p>
            <CopyField label="Webhook URL" value={webhookUrl} />
            <Button variant="primary" onClick={() => setWebhookUrl(null)}>{`I have added it to ${name}`}</Button>
          </div>
        ) : null}
        {connected ? <GatewayFees sayWhy={!demo} storeId={storeId} gateway={gateway} locked={demo ? lockedReason() : canManage ? null : "Only owners and admins can change this."} changed={onChanged} /> : null}
        {!connected ? (
          canManage ? (
            <form className="mx-row" onSubmit={(e) => void submit(e)} autoComplete="off">
              <label className="mx-filter-field">
                <span>{`${name} ${gateway.secretLabel}`}</span>
                <input type="password" name={`${gateway.provider.toLowerCase()}-secret`} aria-label={`${name} ${gateway.secretLabel}`} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} disabled={demo} value={secret} onChange={(e) => setSecret(e.target.value)} />
              </label>
              <Button variant="primary" type="submit" disabled={demo || !secretReady(secret) || busy !== null}>{busy === "connect" ? "Connecting…" : "Connect"}</Button>
            </form>
          ) : <p className="mx-note">Only a store owner or admin can connect {name}.</p>
        ) : canManage ? (
          <div className="mx-row">
            {confirm ? (
              <span className="mx-row" role="group" aria-label={`Confirm disconnect ${name}`}>
                <span className="mx-note">Metrico stops reading {name} payment confirmations. Disconnect {name}?</span>
                <Button variant="primary" onClick={() => void disconnect()}>Yes, disconnect</Button>
                <Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
              </span>
            ) : <Button variant="ghost" onClick={() => setConfirm(true)} disabled={demo || busy !== null}>{busy === "disconnect" ? "Disconnecting…" : "Disconnect"}</Button>}
          </div>
        ) : <p className="mx-note">Only a store owner or admin can change this connection.</p>}
        {demo ? <p className="mx-note" style={{ margin: 0 }} data-testid="source-locked">{lockedReason()}</p> : null}
      </>
    </SourceCard>
  );
}
