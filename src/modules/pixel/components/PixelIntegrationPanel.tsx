"use client";

import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { SourceCard } from "@/modules/connections/SourceCard";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { plainMessage } from "@/shared/lib/plain-message";
import { relativeTime } from "@/shared/lib/format";
import { disconnectPixel, getPixelStatus, installPixel } from "../pixel.api";
import type { PixelStatus } from "../pixel.types";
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
          : plainMessage(result.lastError, "Collection is disabled. Shopify could not remove the pixel; retry disconnect to finish cleanup."),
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
    <SourceCard
      id="pixel-integration"
      ariaLabel="Storefront tracking"
      channel="shopify"
      name="Storefront tracking"
      reads="Visits, carts and checkouts on your storefront."
      badges={[installed ? { label: "Installed", tone: "success" } : { label: "Not installed", tone: "neutral" }]}
      syncLabel="Last activity"
      lastSynced={installed ? (data?.lastEventAt ? relativeTime(data.lastEventAt) : "No events yet") : undefined}
    >
      {status.error ? (
        <StatePanel
          tone="error"
          title="Tracking status could not be loaded."
          action={<button onClick={() => void status.reload()}>Retry</button>}
        />
      ) : null}
      {mutationError ? <p role="alert">{mutationError}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {installed ? (
        <>
          <p>
            To enable browser signals, open Online Store → Themes → Customize →
            App embeds, enable Metrico browser signals and save.
          </p>
          {themeEditorUrl ? (
            <a
              className="secondary-button"
              href={themeEditorUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Shopify theme editor
            </a>
          ) : null}
          {canManage ? (
            <div className={styles.actions}>
              <button
                className="secondary-button"
                disabled={!canManage || installing || disconnecting}
                onClick={() => void install()}
              >
                {installing ? "Repairing…" : "Repair tracking"}
              </button>
              <button
                className="secondary-button"
                disabled={!canManage || installing || disconnecting}
                onClick={() => void disconnect()}
              >
                {disconnecting ? "Disconnecting…" : "Disconnect tracking"}
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <>
        <button
          className="primary-button"
          disabled={!canManage || installing || disconnecting || status.loading}
          onClick={() => void install()}
        >
          {installing ? "Enabling…" : "Enable tracking"}
        </button>
        {canManage ? null : <p className="mx-note">Only store owners and admins can enable tracking.</p>}
        </>
      )}
    </SourceCard>
  );
}
