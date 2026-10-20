"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { api, ApiRequestError } from "@/shared/lib/api";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import styles from "../tracking-workspace.module.css";

type WindsorStatus = {
  configured: boolean;
  capiSupported: boolean;
  connection: null | {
    connected: boolean;
    pending: boolean;
    authorizationExpiresAt: string | null;
    accounts: Array<{ id: string; name: string }>;
    accountId: string | null;
    reportingEnabled: boolean;
    lastSyncAt: string | null;
    nextSyncAt: string;
    lastError: string | null;
  };
};

export function WindsorConnectionPanel() {
  const { store } = useSession();
  const status = useStoreResource<WindsorStatus>("/automation/windsor-meta");
  const { reload } = status;
  const checking = useRef(false);
  const attempt = useRef(0);
  const [busy, setBusy] = useState(false);
  const [polling, setPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [authorizationUrl, setAuthorizationUrl] = useState<string | null>(null);
  const [account, setAccount] = useState("");
  const mounted = useRef(true);
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const connection = status.data?.connection;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      attempt.current += 1;
    };
  }, []);
  const endpoint = `/v1/stores/${store?.id}/automation/windsor-meta`;

  const checkConnection = useCallback(async () => {
    if (checking.current) return;
    checking.current = true;
    const currentAttempt = attempt.current;
    try {
      const result = await api<WindsorStatus>(`${endpoint}/complete`, {
        method: "POST",
        body: "{}",
      });
      if (mounted.current && currentAttempt === attempt.current && result.connection?.connected) {
        setPolling(false);
        setAuthorizationUrl(null);
        setNotice(
          "Facebook authorization complete. Select the ad account for this store.",
        );
        await reload();
      }
    } catch (e) {
      if (e instanceof ApiRequestError && e.code === "WINDSOR_CHECK_COOLDOWN")
        return;
      if (mounted.current && currentAttempt === attempt.current) {
        setPolling(false);
        setError(
          e instanceof Error ? e.message : "Connection could not be checked.",
        );
      }
    } finally {
      checking.current = false;
    }
  }, [endpoint, reload]);

  useEffect(() => {
    if (!polling || !canManage) return;
    let attempts = 0;
    // No background calls once the bounded connection check ends.
    const timer = window.setInterval(() => {
      if (++attempts > 20) {
        setPolling(false);
        setAuthorizationUrl(null);
        window.clearInterval(timer);
        return;
      }
      if (document.visibilityState === "visible") void checkConnection();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [polling, canManage, checkConnection]);

  async function action(path: string, method = "POST", body: object = {}) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api<WindsorStatus & { savedRows?: number }>(
        `${endpoint}${path}`,
        {
          method,
          ...(method === "DELETE" ? {} : { body: JSON.stringify(body) }),
        },
      );
      if (!mounted.current) return;
      if (path === "/sync")
        setNotice(
          result.savedRows
            ? `Imported ${result.savedRows} daily observations.`
            : "Windsor returned no rows. This does not verify advertising activity or metric coverage.",
        );
      await status.reload();
    } catch (e) {
      if (mounted.current)
        setError(
          e instanceof Error
            ? e.message
            : "Windsor could not complete this action.",
        );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function connect() {
    if (busy) return;
    attempt.current += 1;
    setPolling(false);
    setAuthorizationUrl(null);
    // Open during the click so browser popup protection does not discard the handoff.
    const popup = window.open(
      "about:blank",
      "_blank",
      "popup,width=760,height=850",
    );
    if (popup) popup.opener = null;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api<WindsorStatus & { authorizationUrl: string }>(
        `${endpoint}/authorize`,
        { method: "POST", body: "{}" },
      );
      const url = new URL(result.authorizationUrl);
      if (
        url.protocol !== "https:" ||
        url.hostname !== "onboard.windsor.ai" ||
        url.username ||
        url.password ||
        url.port
      )
        throw new Error("The connection link was invalid.");
      if (!mounted.current) {
        popup?.close();
        return;
      }
      // Windsor co-user links are single-use. Only offer the link when the
      // popup was blocked; never offer to reopen a link already navigated to.
      setAuthorizationUrl(popup ? null : result.authorizationUrl);
      setPolling(true);
      if (popup) popup.location.href = result.authorizationUrl;
      await status.reload();
    } catch (e) {
      popup?.close();
      if (mounted.current)
        setError(
          e instanceof Error ? e.message : "Connection could not start.",
        );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <section className={styles.card} aria-label="Meta via Windsor connection">
      <div className={styles.cardHeader}>
        <div>
          <h2>Meta via Windsor</h2>
          <p>Facebook and Instagram advertising insights</p>
        </div>
        <StatusBadge
          status={
            connection?.accountId
              ? "Connected"
              : connection?.connected
                ? "Select account"
                : connection?.pending
                  ? "Waiting for Facebook"
                  : "Not connected"
          }
          tone={connection?.accountId ? "good" : "neutral"}
        />
      </div>
      <p>
        Sign in with your own Facebook account through Windsor and choose the ad
        account for this store.
      </p>
      {status.loading && !status.data ? (
        <p role="status">Loading connection…</p>
      ) : null}
      {status.error ? (
        <p role="alert">
          {status.error}{" "}
          <button
            className="secondary-button"
            onClick={() => void status.reload()}
          >
            Retry
          </button>
        </p>
      ) : null}
      {status.data && !status.data.configured ? (
        <p role="status">
          Windsor setup is awaiting the operator’s backend configuration.
        </p>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {!canManage ? (
        <p>Only store owners and admins can change this connection.</p>
      ) : (
        <>
          <button
            className="primary-button"
            disabled={busy || !status.data?.configured}
            onClick={() => void connect()}
          >
            {busy
              ? "Working…"
              : connection?.connected
                ? "Connect another Facebook account"
                : connection?.pending
                  ? "Start new connection"
                  : "Connect Meta"}
          </button>
          {authorizationUrl ? (
            <p>
              <a
                href={authorizationUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setAuthorizationUrl(null)}
              >
                Open Facebook connection →
              </a>
            </p>
          ) : null}
          {connection?.pending ? (
            <>
              <p>
                Approve Facebook access and click Finish in Windsor.{" "}
                {polling
                  ? "Checking automatically…"
                  : "Return here when finished."}
              </p>
              <p className={styles.muted}>
                If Windsor says “Token is invalid” or its window was closed,
                choose Start new connection to request a fresh link.
              </p>
              <button
                className="secondary-button"
                disabled={busy || polling}
                onClick={() => {
                  setError(null);
                  void checkConnection();
                }}
              >
                Check connection
              </button>
            </>
          ) : null}
          {connection?.connected && connection.accounts.length ? (
            <div>
              <label>
                Ad account for this store
                <select
                  value={account || connection.accountId || ""}
                  onChange={(e) => setAccount(e.target.value)}
                >
                  <option value="" disabled>
                    Select an account
                  </option>
                  {connection.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} · {a.id}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="secondary-button"
                disabled={busy || !(account || connection.accountId)}
                onClick={() =>
                  void action("/account", "POST", {
                    accountId: account || connection.accountId,
                  })
                }
              >
                Use selected account
              </button>
            </div>
          ) : null}
          {connection?.accountId ? (
            <>
              <p>
                Selected account:{" "}
                {connection.accounts.find((a) => a.id === connection.accountId)
                  ?.name ?? connection.accountId}{" "}
                · {connection.accountId}
              </p>
              <button
                className="secondary-button"
                disabled={busy}
                onClick={() => void action("/sync")}
              >
                Import insights now
              </button>
              <button
                className="secondary-button"
                disabled={busy}
                onClick={() =>
                  void action("/settings", "PATCH", {
                    reportingEnabled: !connection.reportingEnabled,
                  })
                }
              >
                {connection.reportingEnabled
                  ? "Pause daily imports"
                  : "Enable daily imports"}
              </button>
            </>
          ) : null}
          {connection?.connected || connection?.pending ? (
            <button
              className="secondary-button"
              disabled={busy}
              onClick={() => {
                attempt.current += 1;
                setPolling(false);
                setAuthorizationUrl(null);
                void action("", "DELETE");
              }}
            >
              Disconnect Windsor from this store
            </button>
          ) : null}
        </>
      )}
      {connection?.accountId ? (
        <p>
          Automatic imports:{" "}
          {connection.reportingEnabled ? "Once daily" : "Paused"}. Last
          completed request:{" "}
          {connection.lastSyncAt
            ? new Date(connection.lastSyncAt).toLocaleString()
            : "None yet"}
          . <Link href="/app/ads?source=windsor">View saved insights →</Link>
        </p>
      ) : null}
      {connection?.lastError ? (
        <p role="status">{connection.lastError}</p>
      ) : null}
      <p className={styles.muted}>
        Reporting imports run through Metrico’s backend. Conversion delivery is unavailable in this release.</p>
    </section>
  );
}
