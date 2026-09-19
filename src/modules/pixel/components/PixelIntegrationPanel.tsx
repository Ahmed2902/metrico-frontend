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
  const collector = data?.collectorUrl ? collectorDescription(data.collectorUrl) : null;

  async function install() {
    if (!storeId || !canManage || installing) return;
    setInstalling(true);
    setMutationError(null);
    setNotice(null);
    try {
      const result = await installPixel(storeId);
      setInstalledResult(result);
      updatePixelInstallation(storeId, {
        status: result.status,
        lastEventAt: result.lastEventAt,
        lastError: result.lastError,
      });
      setNotice("Stride Pixel is installed. Eligible storefront events will appear after Shopify allows analytics processing and the public collector receives them.");
    } catch (error) {
      setMutationError(errorMessage(error, "Stride Pixel could not be installed"));
    } finally {
      setInstalling(false);
    }
  }

  return (
    <section className="integration-provider-card">
      <div className="provider-card-top">
        <div className="provider-identity">
          <div className="provider-logo">P</div>
          <div><span>First-party storefront evidence</span><h2>Stride Pixel</h2><p>Observed Shopify storefront behavior, session journeys, and exact provider-ID touch evidence.</p></div>
        </div>
        <StatusBadge status={status.loading && !data ? "CHECKING" : data?.status ?? "NOT_INSTALLED"} tone={installed ? "good" : data?.status === "ERROR" ? "danger" : data?.status === "PROVISIONING" ? "warn" : "neutral"} />
      </div>

      {status.error && !installedResult ? <StatePanel tone="error" title="Pixel status could not be loaded." description={status.error} action={<button className="secondary-button" type="button" onClick={() => void status.reload()}>Retry</button>} /> : null}
      {mutationError ? <StatePanel tone="error" title="Pixel installation was not changed." description={mutationError} /> : null}
      {notice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Stride Pixel</span><strong>{notice}</strong></div></div> : null}

      {data ? <>
        <div className="provider-detail-row">
          <div><span>Installation</span><strong>{data.status === "NOT_INSTALLED" ? "Not installed" : relativeTime(data.installedAt)}</strong></div>
          <div><span>Last eligible event</span><strong>{relativeTime(data.lastEventAt)}</strong></div>
          <div><span>Shopify pixel ID</span><strong>{data.shopifyWebPixelId ?? "—"}</strong></div>
          <div><span>Collector destination</span><strong title={data.collectorUrl ?? undefined}>{collector?.label ?? "Unavailable"}</strong></div>
        </div>

        {collector?.localOnly ? <StatePanel tone="error" eyebrow="COLLECTOR UNREACHABLE FROM SHOPIFY" title="The installed Pixel points to a local-only collector." description="A customer browsing the Shopify-hosted storefront cannot POST events to localhost or 127.0.0.1 on your development machine. Configure PIXEL_COLLECTOR_URL (or APP_URL) to a public HTTPS backend, then reinstall / repair the Pixel." /> : null}

        {installed && !data.lastEventAt && !collector?.localOnly ? <StatePanel eyebrow="NO EVENTS RECEIVED YET" title="Installation is active, but Stride has not received an eligible storefront event." description="When testing, accept analytics consent on the storefront first. Stride intentionally ignores events when Shopify reports analytics processing is not allowed. Also make sure the collector above points to the same backend/database that your local dashboard is reading." /> : null}

        {installed && data.lastEventAt ? <div className="pixel-test-guide"><strong>Storefront test checklist</strong><span>1. Open the storefront with analytics consent allowed.</span><span>2. View a product, add it to cart, open cart, and start checkout.</span><span>3. Refresh this status: “Last eligible event” should move forward before session rollups are expected to change.</span></div> : null}

        <div className="scope-row"><span>Required Shopify scopes</span><div>{data.requiredShopifyScopes.map((scope) => <code key={scope}>{scope}</code>)}</div></div>
        {data.lastError ? <StatePanel tone="error" eyebrow="LAST INSTALLATION ERROR" title="Shopify Pixel needs attention." description={data.lastError} /> : null}

        <div className="provider-card-actions">
          <button className={installed ? "secondary-button" : "primary-button"} type="button" disabled={!canManage || installing || data.status === "PROVISIONING"} onClick={() => void install()}>{installing ? "Installing…" : installed ? "Reinstall / repair pixel" : data.status === "PROVISIONING" ? "Installation in progress" : "Install Stride Pixel"}</button>
          <button className="secondary-button" type="button" disabled={status.loading} onClick={() => void status.reload()}>Refresh event status</button>
          <Link className="secondary-button" href="/app/behavior">Behavior analytics</Link>
          <Link className="secondary-button" href="/app/behavior/sessions">Session explorer</Link>
        </div>

        <PixelOperationalHealthPanel />
        {!canManage ? <StatePanel eyebrow="READ ONLY" title="Only store Owners/Admins can install or repair the Pixel." description="You can inspect status, behavior analytics, attribution evidence, and pseudonymous sessions with your current store access." /> : null}
      </> : status.loading ? <div className="surface-loading">Reading Stride Pixel installation state…</div> : null}
    </section>
  );
}

function collectorDescription(value: string) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    const localOnly = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname.endsWith(".local");
    return { localOnly, label: `${url.protocol}//${url.host}` };
  } catch {
    return { localOnly: false, label: value };
  }
}
