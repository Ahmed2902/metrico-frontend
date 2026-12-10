"use client";

import { useState, type FormEvent } from "react";

import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { plainError } from "@/modules/connections/plain-error";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { MetaIntegrationPanel, type MetaRequestStep } from "./MetaIntegrationPanel";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import {
  submitMetaBetaAccess,
  type MetaBetaAccess,
  type MetaBetaStatus,
} from "../meta-beta-access.api";

const LABEL: Record<MetaBetaStatus, string> = {
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  DECLINED: "Not approved",
};

const DEVELOPER_REQUESTS_URL = "https://developers.facebook.com/settings/developer/requests/";

function FindFacebookId() {
  return (
    <div data-testid="meta-beta-find-id">
      <p>
        <strong>How do I find my Facebook ID?</strong>
      </p>
      <ol>
        <li>Log in to facebook.com with the personal account you use to manage your ad account.</li>
        <li>Click your profile picture, then open your profile.</li>
        <li>
          Look at the address in your browser. If it looks like <code>facebook.com/profile.php?id=1000…</code>, the number
          after <code>id=</code> is your Facebook ID.
        </li>
        <li>
          If it shows your name instead, such as <code>facebook.com/jane.doe</code>, paste that whole link below. We accept
          the link or your username as well as the number.
        </li>
      </ol>
      <p>Never enter your password, an access token or an app secret.</p>
    </div>
  );
}

/** Shown once Metrico has added the merchant as a Meta tester. They must accept before OAuth works. */
function AcceptInvitationSteps() {
  return (
    <div data-testid="meta-beta-accept-steps">
      <p>
        <strong>Before you connect, accept Meta&apos;s tester invitation:</strong>
      </p>
      <p>Use the Facebook account whose ID you sent us. Either way works:</p>
      <ol>
        <li>
          <strong>On Facebook:</strong> open Facebook Settings (profile picture &rarr; Settings &amp; privacy &rarr;
          Settings), go to <strong>Apps and Websites</strong>, scroll to <strong>Requests</strong>, find Metrico and
          choose <strong>Accept</strong>. Meta may also have sent a notification or an email about it.
        </li>
        <li>
          <strong>Or on Meta for Developers:</strong> open{" "}
          <a href={DEVELOPER_REQUESTS_URL} target="_blank" rel="noreferrer">
            Developer requests
          </a>
          , find Metrico and choose Accept.
        </li>
        <li>Come back here and choose Connect Meta, signing in with that same Facebook account.</li>
      </ol>
      <p>
        Accepting only lets you try Metrico. It does not give access to an ad account, so you still need existing
        permission on the ad account you want to connect.
      </p>
    </div>
  );
}

export function MetaBetaAccessView({
  access,
  canManage,
  busy,
  error,
  onSubmit,
  connectAction,
  bare = false,
}: {
  access: MetaBetaAccess;
  canManage: boolean;
  busy: boolean;
  error: string | null;
  onSubmit: (input: { facebookId: string; consent: boolean }) => void;
  /** The existing Connect Meta button. It is rendered only once the backend allows it. */
  connectAction?: React.ReactNode;
  /** Inside the Meta card the card header already names it, so the section title and the accept steps (shown at the connect step instead) are left out. */
  bare?: boolean;
}) {
  const [facebookId, setFacebookId] = useState("");
  const [consent, setConsent] = useState(false);
  const status = access.request?.status ?? null;

  // Self-serve means the temporary gate is off, so there is nothing to request. The connection
  // action still has to render, because this card is the only place the Meta panel is mounted.
  if (access.mode === "self_serve") return <>{connectAction}</>;

  const accepted = status === "ACCEPTED";
  // The form is always offered to an Owner or Admin, so a merchant can switch to another Facebook account.
  const showForm = canManage;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (consent && facebookId.trim()) onSubmit({ facebookId: facebookId.trim(), consent });
  }

  const form = (
    <form onSubmit={submit}>
      <label>
        {status ? "Facebook ID of the account you want to use" : "Your Facebook ID"}
        <input
          type="text"
          value={facebookId}
          maxLength={300}
          autoComplete="off"
          placeholder="1000123456789 or facebook.com/profile.php?id=…"
          onChange={(event) => setFacebookId(event.target.value)}
          required
        />
      </label>
      <FindFacebookId />
      <p>
        We use this only to add you to our restricted Meta beta app. A Metrico team member does this by hand, so it can take
        some time. Meta then sends you its own invitation, which you must accept before you connect.
      </p>
      <label>
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /> I agree to share
        this Facebook ID with Metrico for this purpose.
      </label>
      <button className="primary-button" type="submit" disabled={busy || !consent || !facebookId.trim()}>
        {busy ? "Sending…" : status ? "Send another request" : "Request Meta Ads beta access"}
      </button>
    </form>
  );

  return (
    <section aria-labelledby={bare ? undefined : "meta-beta-title"} aria-label={bare ? "Request Meta tester access" : undefined} data-testid="meta-beta-access">
      {bare ? null : (
        <h3 id="meta-beta-title">
          Meta Ads <StatusBadge status="Beta" tone="info" />
        </h3>
      )}

      {status ? (
        <p role="status">
          <StatusBadge
            status={LABEL[status]}
            tone={status === "ACCEPTED" ? "good" : status === "DECLINED" ? "danger" : "neutral"}
          />{" "}
          {access.request?.message}
        </p>
      ) : (
        <p>Meta Ads is invite-only while we complete Meta&apos;s approvals. Send us your Facebook ID to join the beta.</p>
      )}

      {status === "PENDING" && access.request?.facebookId ? (
        <p>
          We received the ID <code>{access.request.facebookId}</code>. Reload this page later to see whether you have been
          accepted.
        </p>
      ) : null}

      {accepted && !bare ? <AcceptInvitationSteps /> : null}

      {/* Connect is never hidden: Meta itself shows an error page to an account that was not invited. */}
      {connectAction}

      {showForm ? (
        <div data-testid="meta-beta-request">
          <p>
            <strong>{status ? "Want to use a different Facebook account? Send another request." : "Request access"}</strong>
          </p>
          {status === "PENDING" ? <p>Only the newest ID is kept, and we are notified again.</p> : null}
          {form}
        </div>
      ) : null}

      {!canManage ? <p>Ask a store Owner or Admin to request access.</p> : null}
      {error ? <StatePanel tone="error" title="Request failed" description={error} /> : null}
    </section>
  );
}

/** Mounted in IntegrationsScreen (AHM-138). Loads the tester request and hands it to the Meta card as its first step. With the gate off there is no first step. */
export function MetaBetaAccessCard() {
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
      setError(plainError(requestError, "Your request could not be sent."));
    } finally {
      setBusy(false);
    }
  }

  if (!store) return null;
  if (!resource.data && !resource.error) return null;
  const access = resource.data;
  if (access?.mode === "self_serve") return <MetaIntegrationPanel />;
  const status = access?.request?.status ?? null;
  const request: MetaRequestStep = {
    done: status === "ACCEPTED",
    summary: status === "ACCEPTED" ? "Accepted" : null,
    beforeConnect: status === "ACCEPTED" ? <AcceptInvitationSteps /> : undefined,
    render: (connectAction) => access ? (
      <MetaBetaAccessView
        bare
        access={access}
        canManage={canManage}
        busy={busy}
        error={error}
        onSubmit={(input) => void run(() => submitMetaBetaAccess(store.id, input))}
        connectAction={connectAction}
      />
    ) : (
      <>
        <StatePanel tone="error" title="Beta access could not be loaded." description="Try again later, or contact support if it keeps happening. You can still connect Meta." />
        {connectAction}
      </>
    ),
  };
  return <MetaIntegrationPanel request={request} />;
}
