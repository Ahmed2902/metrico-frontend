"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { api, ApiRequestError } from "@/shared/lib/api";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import styles from "../tracking-workspace.module.css";

export type MetaConnectionStatus = {
  configured: boolean;
  capiSupported: boolean;
  connection: null | {
    connected: boolean;
    pending: boolean;
    authorizationExpiresAt: string | null;
    accounts: Array<{ id: string; name: string }>;
    accountId: string | null;
    lastError: string | null;
  };
};

export function MetaIntegrationPanel({ connectBlockedReason }: { connectBlockedReason?: string | null }) {
  const { store, reloadStores } = useSession();
  const status = useStoreResource<MetaConnectionStatus>("/automation/windsor-meta");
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
      const result = await api<MetaConnectionStatus>(`${endpoint}/complete`, {
        method: "POST",
        body: "{}",
      });
      if (mounted.current && currentAttempt === attempt.current && result.connection?.connected) {
        setPolling(false);
        setAuthorizationUrl(null);
        setNotice(
          "Facebook authorization complete.",
        );
        if (result.connection.accounts.length === 1 && !result.connection.accountId) {
          await api(`${endpoint}/account`, { method: "POST", body: JSON.stringify({ accountId: result.connection.accounts[0].id }) });
        }
        await reload();
        await reloadStores();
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
  }, [endpoint, reload, reloadStores]);

  useEffect(() => {
    if (!connection?.pending || !canManage) return;
    setPolling(true);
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
  }, [connection?.pending, connection?.authorizationExpiresAt, canManage, checkConnection]);

  async function action(path: string, method = "POST", body: object = {}) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api<MetaConnectionStatus>(
        `${endpoint}${path}`,
        {
          method,
          ...(method === "DELETE" ? {} : { body: JSON.stringify(body) }),
        },
      );
      if (!mounted.current) return;
      await status.reload();
      await reloadStores();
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
    setAccount("");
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
      const result = await api<MetaConnectionStatus & { authorizationUrl: string }>(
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
    <section id="meta-integration" className={styles.card} aria-label="Meta connection">
      <div className={styles.cardHeader}>
        <div className={styles.identity}>
          <span className={styles.logo} aria-hidden="true"><Image src="/brand/providers/meta.svg" width={24} height={24} alt="" /></span>
          <div><h2>Meta</h2><p>Facebook and Instagram advertising insights</p></div>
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
          Meta connection is temporarily unavailable. Please try again later.
        </p>
      ) : null}
      {connectBlockedReason ? <p role="status">{connectBlockedReason}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {!canManage ? (
        <p>Only store owners and admins can change this connection.</p>
      ) : (
        <>
          <button
            className="primary-button"
            disabled={busy || !status.data?.configured || Boolean(connectBlockedReason)}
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
            </>
          ) : null}
          {connection?.connected && (connection.accounts.length > 1 || !connection.accountId) ? (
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
                setAccount("");
                void action("", "DELETE");
              }}
            >
              Disconnect Meta account
            </button>
          ) : null}
        </>
      )}
      {connection?.accountId ? (
        <p>
          Reports appear after the scheduled data delivery. <Link href="/app/ads?source=windsor">View Meta insights →</Link>
        </p>
      ) : null}
      {connection?.lastError ? (
        <p role="status">{connection.lastError}</p>
      ) : null}
      <p className={styles.muted}>
        Connection provided by Windsor.ai.</p>
    </section>
  );
}
