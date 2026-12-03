"use client";

import { useState, type FormEvent } from "react";

import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import {
  submitMetaBetaAccess,
  withdrawMetaBetaAccess,
  type MetaBetaAccess,
  type MetaBetaStatus,
} from "../meta-beta-access.api";

const LABEL: Record<MetaBetaStatus, string> = {
  PENDING: "Pending",
  INVITATION_SENT: "Invitation sent",
  ACCEPTED: "Accepted",
  DECLINED_BLOCKED: "Not approved",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
};

/** Merchants may open the form again after these end states. */
const CAN_REQUEST: ReadonlyArray<MetaBetaStatus | null> = [null, "DECLINED_BLOCKED", "WITHDRAWN", "EXPIRED"];

export function MetaBetaAccessView({
  access,
  canManage,
  busy,
  error,
  onSubmit,
  onWithdraw,
  connectAction,
}: {
  access: MetaBetaAccess;
  canManage: boolean;
  busy: boolean;
  error: string | null;
  onSubmit: (input: { identifier: string; consent: boolean }) => void;
  onWithdraw: () => void;
  /** The existing Connect Meta Ads button. It is rendered only once the backend allows it. */
  connectAction?: React.ReactNode;
}) {
  const [identifier, setIdentifier] = useState("");
  const [consent, setConsent] = useState(false);
  const status = access.request?.status ?? null;

  // Self-serve means the temporary gate is off, so there is nothing to request. The connection
  // action still has to render, because this card is the only place the Meta panel is mounted.
  if (access.mode === "self_serve") return access.canConnect ? <>{connectAction}</> : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (consent && identifier.trim()) onSubmit({ identifier: identifier.trim(), consent });
  }

  return (
    <section aria-labelledby="meta-beta-title" data-testid="meta-beta-access">
      <h3 id="meta-beta-title">
        Meta Ads <StatusBadge status="Beta" tone="info" />
      </h3>

      {status ? (
        <p>
          <StatusBadge status={LABEL[status]} tone={status === "ACCEPTED" ? "good" : status === "DECLINED_BLOCKED" ? "danger" : "neutral"} />{" "}
          {access.request?.message}
        </p>
      ) : (
        <p>Meta Ads is invite-only while we complete Meta&apos;s approvals. Request access to join the beta.</p>
      )}

      {access.canConnect ? connectAction : null}

      {canManage && status && (status === "PENDING" || status === "INVITATION_SENT") ? (
        <button className="secondary-button" type="button" disabled={busy} onClick={onWithdraw}>
          Withdraw request
        </button>
      ) : null}

      {canManage && CAN_REQUEST.includes(status) ? (
        <form onSubmit={submit}>
          <label>
            Facebook account email or Facebook User ID
            <input
              type="text"
              value={identifier}
              maxLength={320}
              autoComplete="off"
              onChange={(event) => setIdentifier(event.target.value)}
              required
            />
          </label>
          <p>
            We use this only to request access to our restricted Meta beta app. A Metrico team member sends the invitation
            in Meta for Developers by hand, so it can take some time. Meta then sends you its own invitation, which you must
            accept. Accepting it does not give access to an ad account: you still connect with Meta and need existing
            permission on the ad account. Never enter a password, access token or app secret here.
          </p>
          <label>
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /> I agree to
            share this identifier for this purpose.
          </label>
          <button className="primary-button" type="submit" disabled={busy || !consent || !identifier.trim()}>
            Request Meta Ads beta access
          </button>
        </form>
      ) : null}

      {!canManage ? <p>Ask a store Owner or Admin to request access.</p> : null}
      {error ? <StatePanel tone="error" title="Request failed" description={error} /> : null}
    </section>
  );
}

/** Mounted in IntegrationsScreen (AHM-138). The Meta panel is passed as `connectAction` and shown only when allowed. */
export function MetaBetaAccessCard({ connectAction }: { connectAction?: React.ReactNode }) {
  const { store } = useSession();
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const [version, setVersion] = useState(0);
  const resource = useStoreResource<MetaBetaAccess>(store ? "/integrations/meta/beta-access" : null, version);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await work();
      setVersion((value) => value + 1);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  if (!store) return null;
  if (resource.error) return <StatePanel tone="error" title="Beta access could not be loaded." description={resource.error} />;
  if (!resource.data) return null;

  return (
    <MetaBetaAccessView
      access={resource.data}
      canManage={canManage}
      busy={busy}
      error={error}
      onSubmit={(input) => void run(() => submitMetaBetaAccess(store.id, input))}
      onWithdraw={() => void run(() => withdrawMetaBetaAccess(store.id))}
      connectAction={connectAction}
    />
  );
}
