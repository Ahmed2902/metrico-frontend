"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { relativeTime } from "@/shared/lib/format";
import { getPixelStatus, installPixel } from "../pixel.api";
import type { PixelInstallResult } from "../pixel.types";
import { PixelOperationalHealthPanel } from "./PixelOperationalHealthPanel";

export function PixelIntegrationPanel() {
  const { store, updatePixelInstallation } = useSession();
  const storeId = store?.id ?? null;
  const shopifyActive = store?.shopifyConnection?.status === "ACTIVE";
  const status = useApiResource(
    storeId && shopifyActive ? `pixel-status:${storeId}` : null,
    () => getPixelStatus(storeId!),
  );
  const [installedResult, setInstalledResult] = useState<PixelInstallResult | null>(null);
  const [installing, setInstalling] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!store || !shopifyActive) return null;
  const canManage = store.role === "OWNER" || store.role === "ADMIN";
  const data = installedResult ?? status.data;
  const installed = data?.status === "ACTIVE";
  const publicClientId = process.env.NEXT_PUBLIC_SHOPIFY_API_KEY?.trim();
  const themeEditorUrl = publicClientId && /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(store.myshopifyDomain)
    ? `https://${store.myshopifyDomain}/admin/themes/current/editor?${new URLSearchParams({
        context: "apps", template: "index", activateAppId: `${publicClientId}/browser-signals`,
      })}`
    : null;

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
      setInstalledResult(result);
      updatePixelInstallation(storeId, {
        status: result.status,
        lastEventAt: result.lastEventAt,
        lastError: result.lastError,
      });
      setNotice("Metrico Pixel is installed. Storefront events will appear after eligible customer activity is received.");
    } catch (error) {
      setMutationError(errorMessage(error, "Metrico Pixel could not be installed"));
    } finally {
      setInstalling(false);
    }
  }

  return (
    <section className="integration-provider-card">
      <div className="provider-card-top">
        <div className="provider-identity">
          <div className="provider-logo">P</div>
          <div>
            <span>First-party storefront evidence</span>
            <h2>Metrico Pixel</h2>
            <p>Observed Shopify storefront behavior, session journeys, and exact provider-ID touch evidence.</p>
          </div>
        </div>
        <StatusBadge
          status={status.loading && !data ? "CHECKING" : data?.status ?? "NOT_INSTALLED"}
          tone={installed ? "good" : data?.status === "ERROR" ? "danger" : data?.status === "PROVISIONING" ? "warn" : "neutral"}
        />
      </div>

      {status.error && !installedResult ? <StatePanel tone="error" title="Pixel status could not be loaded." description={status.error} action={<button className="secondary-button" type="button" onClick={() => void status.reload()}>Retry</button>} /> : null}
      {mutationError ? <StatePanel tone="error" title="Pixel installation was not changed." description={mutationError} /> : null}
      {notice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Metrico Pixel</span><strong>{notice}</strong></div></div> : null}

      {data ? (
        <>
          <div className="provider-detail-row">
            <div><span>Installation</span><strong>{data.status === "NOT_INSTALLED" ? "Not installed" : relativeTime(data.installedAt)}</strong></div>
            <div><span>Last event</span><strong>{relativeTime(data.lastEventAt)}</strong></div>
            <div><span>Shopify pixel ID</span><strong>{data.shopifyWebPixelId ?? "—"}</strong></div>
            <div><span>Collector</span><strong>{data.collectorUrl ? "Configured" : "Unavailable"}</strong></div>
          </div>

          {data.lastError ? <StatePanel tone="error" eyebrow="LAST INSTALLATION ERROR" title="Shopify Pixel needs attention." description={data.lastError} /> : null}

          <div className="provider-card-actions">
            <button className={installed ? "secondary-button" : "primary-button"} type="button" disabled={!canManage || installing || data.status === "PROVISIONING"} onClick={() => void install()}>
              {installing ? "Installing…" : installed ? "Reinstall / repair pixel" : data.status === "PROVISIONING" ? "Installation in progress" : "Install Metrico Pixel"}
            </button>
            <Link className="secondary-button" href="/app/behavior">Behavior analytics</Link>
            <Link className="secondary-button" href="/app/attribution">Journey attribution</Link>
            <Link className="secondary-button" href="/app/behavior/sessions">Session explorer</Link>
          </div>

          <StatePanel
            eyebrow="OPTIONAL BROWSER PAIRING"
            title="Enable the Metrico browser signals app embed"
            description="For browser and server purchase pairing, open your published theme, enable Metrico browser signals under App embeds, then click Save. Return to Signal quality to choose your pairing settings and verify events. The Metrico Pixel above collects storefront events independently. Before enabling pairing, check whether another app already sends events to the same ad destination."
            action={themeEditorUrl ? (
              <a className="secondary-button" href={themeEditorUrl} target="_blank" rel="noopener noreferrer">Open Shopify theme editor</a>
            ) : <span>In Shopify: Online Store → Themes → Customize → App embeds.</span>}
          />
          <Link className="secondary-button" href="/app/integrations#signal-quality">Check signal quality and pairing</Link>
          <PixelOperationalHealthPanel />

          {!canManage ? <StatePanel eyebrow="READ ONLY" title="Only store Owners/Admins can install or repair the Pixel." description="You can inspect status, behavior analytics, attribution evidence, and pseudonymous sessions with your current store access." /> : null}
        </>
      ) : status.loading ? <div className="surface-loading">Reading Metrico Pixel installation state…</div> : null}
    </section>
  );
}
