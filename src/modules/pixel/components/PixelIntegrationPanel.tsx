"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { relativeTime } from "@/shared/lib/format";
import { disconnectPixel, getPixelStatus, installPixel } from "../pixel.api";
import type { PixelStatus } from "../pixel.types";
import {
  MerchantAction,
  TrackingDisclosure,
} from "@/modules/integrations/components/TrackingWorkspace";
import styles from "@/modules/integrations/tracking-workspace.module.css";

export function PixelIntegrationPanel() {
  const { store, updatePixelInstallation } = useSession();
  const storeId = store?.id ?? null;
  const shopifyActive = store?.shopifyConnection?.status === "ACTIVE";
  const status = useApiResource(
    storeId && shopifyActive ? `pixel-status:${storeId}` : null,
    () => getPixelStatus(storeId!),
  );
  const [installedResult, setInstalledResult] = useState<PixelStatus | null>(
    null,
  );
  const [installing, setInstalling] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!store || !shopifyActive) return null;
  const canManage = store.role === "OWNER" || store.role === "ADMIN";
  const data =
    installedResult?.storeId === storeId ? installedResult : status.data;
  const installed = data?.status === "ACTIVE";
  const publicClientId = process.env.NEXT_PUBLIC_SHOPIFY_API_KEY?.trim();
  const themeEditorUrl =
    publicClientId &&
    /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(store.myshopifyDomain)
      ? `https://${store.myshopifyDomain}/admin/themes/current/editor?${new URLSearchParams(
          {
            context: "apps",
            template: "index",
            activateAppId: `${publicClientId}/browser-signals`,
          },
        )}`
      : null;

  async function disconnect() {
    if (!storeId || !canManage || installing || disconnecting) return;
    if (
      !window.confirm(
        "Disconnect Metrico Pixel? Storefront collection will stop. Shopify order reporting and your ad account connections stay connected. You can enable tracking again later.",
      )
    )
      return;
    setDisconnecting(true);
    setMutationError(null);
    setNotice(null);
    try {
      const result = await disconnectPixel(storeId);
      setInstalledResult({ ...result, storeId });
      updatePixelInstallation(storeId, {
        status: result.status,
        lastEventAt: result.lastEventAt ?? null,
        lastError: result.lastError ?? null,
      });
      setNotice(
        result.remotePixelRemoved
          ? "Metrico Pixel disconnected. If you enabled the Metrico browser signals app embed, turn it off in Shopify’s theme editor and save."
          : (result.lastError ??
              "Collection is disabled. Shopify could not remove the pixel; retry disconnect to finish cleanup."),
      );
    } catch (error) {
      setMutationError(
        errorMessage(error, "Metrico Pixel could not be disconnected"),
      );
    } finally {
      setDisconnecting(false);
    }
  }

  async function install() {
    if (!storeId || !canManage || installing) return;
    setInstalling(true);
    setMutationError(null);
    setNotice(null);
    try {
      const result = await installPixel(storeId);
      // The mutation response is the committed installation state. Reuse it directly instead of
      // following POST /install with a redundant GET /status, and update the Store session summary
      // so every read-only Pixel page can avoid its own status prerequisite request.
      setInstalledResult({ ...result, storeId });
      updatePixelInstallation(storeId, {
        status: result.status,
        lastEventAt: result.lastEventAt,
        lastError: result.lastError,
      });
      setNotice(
        "Metrico Pixel is installed. Storefront events will appear after eligible customer activity is received.",
      );
    } catch (error) {
      setMutationError(
        errorMessage(error, "Metrico Pixel could not be installed"),
      );
    } finally {
      setInstalling(false);
    }
  }

  return (
    <section
      id="pixel-integration"
      className={styles.card}
      aria-label="Metrico Pixel connection"
    >
      <div className={styles.cardHeader}>
        <div className={styles.identity}>
          <span className={styles.logo} aria-hidden="true">
            P
          </span>
          <div>
            <h2>Metrico Pixel</h2>
            <p>Store visits, carts and checkout activity</p>
          </div>
        </div>
        <StatusBadge
          status={
            status.loading && !data
              ? "Checking"
              : installed
                ? "Enabled"
                : "Not enabled"
          }
          tone={installed ? "good" : "neutral"}
        />
      </div>
      <p>
        {installed
          ? "Storefront tracking is enabled. Events appear after permitted customer activity."
          : "Enable storefront tracking through your Shopify connection. Events appear after permitted customer activity."}
      </p>
      {status.error && !installedResult ? (
        <StatePanel
          tone="error"
          title="We couldn’t check storefront tracking."
          action={
            <button
              className="secondary-button"
              onClick={() => void status.reload()}
            >
              Try again
            </button>
          }
        />
      ) : null}
      {mutationError ? (
        <StatePanel
          tone="error"
          title="Tracking needs attention."
          description={mutationError}
        />
      ) : null}
      {notice ? (
        <p role="status" className={styles.notice}>
          {notice}
        </p>
      ) : null}
      {!installed ? (
        <MerchantAction
          title="Enable tracking for this store"
          steps={[
            "Choose Enable tracking below. Metrico installs its Shopify pixel.",
            "Open the storefront and visit a product after your privacy choices allow tracking.",
          ]}
          after="Your first permitted activity will appear on the Events page."
        >
          <button
            className="primary-button"
            disabled={
              !canManage ||
              installing ||
              disconnecting ||
              status.loading ||
              data?.status === "PROVISIONING"
            }
            onClick={() => void install()}
          >
            {installing
              ? "Enabling…"
              : data?.status === "PROVISIONING"
                ? "Enabling in Shopify…"
                : "Enable tracking"}
          </button>
        </MerchantAction>
      ) : (
        <>
          <p className={styles.muted}>
            Last activity: {relativeTime(data?.lastEventAt)}
          </p>
          <Link className="secondary-button" href="/app/events">
            View events
          </Link>
          <TrackingDisclosure title="Enable Shopify app embed (optional)">
            <MerchantAction
              optional
              title="Enable the Shopify app embed for browser signals and cart recovery"
              steps={[
                "Open your published theme in Shopify’s theme editor.",
                "Under App embeds, enable Metrico browser signals, then click Save.",
                "Return to Metrico. If you enable Meta browser pairing, first review other trackers using the same pixel.",
              ]}
              after="The embed can provide browser signals and a cart backup. This page cannot verify whether you saved the theme setting."
            >
              {themeEditorUrl ? (
                <a
                  className="secondary-button"
                  href={themeEditorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open Shopify theme editor
                </a>
              ) : (
                <p>
                  In Shopify, open Online Store → Themes → your current theme →
                  App embeds.
                </p>
              )}
            </MerchantAction>
          </TrackingDisclosure>
          <TrackingDisclosure title="Repair or inspect installation">
            <p className={styles.muted}>
              Repair only when tracking has stopped or Shopify reports an
              installation problem.
            </p>
            {data?.lastError ? <p role="status">{data.lastError}</p> : null}
            <button
              className="secondary-button"
              disabled={!canManage || installing || disconnecting}
              onClick={() => void install()}
            >
              {installing ? "Repairing…" : "Repair tracking"}
            </button>
            <dl>
              <dt>Shopify pixel ID</dt>
              <dd>{data?.shopifyWebPixelId ?? "Unavailable"}</dd>
              <dt>Installed</dt>
              <dd>{relativeTime(data?.installedAt)}</dd>
            </dl>
          </TrackingDisclosure>
        </>
      )}
      {canManage &&
      data &&
      data.status !== "NOT_INSTALLED" &&
      (data.status !== "DISABLED" || data.shopifyWebPixelId) ? (
        <div className={styles.actions}>
          <button
            className="secondary-button"
            disabled={installing || disconnecting}
            onClick={() => void disconnect()}
          >
            {disconnecting ? "Disconnecting…" : "Disconnect Metrico Pixel"}
          </button>
        </div>
      ) : null}
      {!canManage ? (
        <p className={styles.muted}>
          Ask a store owner or admin to enable or repair tracking.
        </p>
      ) : null}
    </section>
  );
}
