"use client";

import { useState, type FormEvent } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { storeApi } from "@/shared/lib/store-api";
import { errorMessage } from "@/shared/lib/error-message";
import styles from "../tracking-workspace.module.css";

const base = "/automation/make-meta/http-poc";

type Status = {
  available: boolean;
  merchantAuthorization: {
    configured: boolean;
    method: "MAKE_CREDENTIAL_REQUESTS";
    requiresMakeLogin: true;
    needsPartnerOrEnterprise: true;
    attachesToMetrico: false;
  };
};
type Created = {
  receipt: string;
  authorizationUrl: string;
  status: "pending";
  requiresMakeLogin: true;
  attachesToMetrico: false;
  instructions: string;
};
type RequestStatus = {
  status: "pending" | "authorized" | "declined" | "incomplete" | "invalid" | "partially_authorized";
  authorizedInMake: boolean;
  connectedToMetrico: false;
  note: string;
};

export function MakeMerchantPocPanel() {
  const { store } = useSession();
  const status = useStoreResource<Status>(store ? base : null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [creating, setCreating] = useState(false);
  const [checking, setChecking] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [check, setCheck] = useState<RequestStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const allowed = store?.role === "OWNER" || store?.role === "ADMIN";
  if (!store || !allowed || !status.data || (!status.data.available && !status.data.merchantAuthorization.configured)) {
    return null;
  }
  const canCreate = status.data.merchantAuthorization.configured;

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store || creating || !canCreate) return;
    setCreating(true);
    setError(null);
    setCreated(null);
    setCheck(null);
    try {
      const response = await storeApi<Created>(store.id, base + "/merchant-request", {
        method: "POST", body: JSON.stringify({ name: name.trim(), email: email.trim() }),
        cache: "no-store",
      });
      setCreated(response);
    } catch (reason) {
      setError(errorMessage(reason, "Make did not create the test authorization request."));
    } finally {
      setCreating(false);
    }
  }

  async function checkStatus() {
    if (!store || !created || checking) return;
    setChecking(true);
    setError(null);
    try {
      setCheck(await storeApi<RequestStatus>(store.id, base + "/merchant-status", {
        method: "POST", body: JSON.stringify({ receipt: created.receipt }),
        cache: "no-store",
      }));
    } catch (reason) {
      setError(errorMessage(reason, "Make could not verify the credential-request status."));
    } finally {
      setChecking(false);
    }
  }

  return (
    <section className={styles.card} aria-label="Separate Meta merchant authorization experiment">
      <div className={styles.cardHeader}>
        <div>
          <h2>Different merchant · Meta authorization experiment</h2>
          <p>Make Credential Requests · experimental, not active onboarding</p>
        </div>
      </div>
      <p>
        Test with a second Facebook user, not the account already connected in Make.
        Make will invite that user and ask them to authorize the Facebook Insights
        connection. They may have to create or sign in to a Make account first.
      </p>
      <p>
        Make requires approved Partner or Enterprise access to create credential
        requests. Even an authorized request does not select an ad account in
        Metrico or enable Metrico reporting for that merchant.
      </p>
      {!canCreate ? (
        <p role="status">
          This experiment needs an operator Make API token and team ID configured
          on the Metrico backend. No invitation can be created yet.
        </p>
      ) : (
        <form onSubmit={(event) => void create(event)}>
          <label>
            Test recipient name
            <input required minLength={2} maxLength={100} value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name" />
          </label>
          <label>
            Test recipient email
            <input type="email" required maxLength={254} value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email" />
          </label>
          <p>
            By clicking below, you ask Make to send an invitation to this email.
            Use a test account you control or a recipient who has agreed.
          </p>
          <button type="submit" className="secondary-button" disabled={creating || !name.trim() || !email.trim()}>
            {creating ? "Requesting authorization…" : "Invite second merchant through Make"}
          </button>
        </form>
      )}
      {error ? <p role="alert">{error}</p> : null}
      {created ? (
        <div role="status">
          <p>Make credential request created. Open the authorization link using the recipient&apos;s account.</p>
          <a href={created.authorizationUrl} target="_blank" rel="noopener noreferrer" className="secondary-button">
            Open Make authorization ↗
          </a>
          <p>{created.instructions}</p>
          <button type="button" className="secondary-button" disabled={checking} onClick={() => void checkStatus()}>
            {checking ? "Checking…" : "Check authorization status"}
          </button>
          {check ? (
            <p>
              Make status: <strong>{check.status}</strong>.
              {" "}{check.note}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
