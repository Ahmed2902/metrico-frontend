"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getGoogleAdsStatus, getTikTokStatus } from "@/modules/advertising/advertising.api";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { launchFeatures } from "@/shared/config/features";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { relativeTime } from "@/shared/lib/format";
import { AdsScreen } from "./AdsScreen";
import { AdvertisingNav } from "./AdvertisingNav";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "./AdvertisingProviderScope";

function connectedStatus(status: string | null | undefined) {
  return status === "ACTIVE" || status === "REAUTH_REQUIRED";
}

export function ProviderNeutralAdsScreen() {
  const searchParams = useSearchParams();
  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const googleStatus = useApiResource(
    storeId && (provider === "GOOGLE_ADS" || provider === "ALL") ? `google-ads-status:${storeId}` : null,
    () => getGoogleAdsStatus(storeId!),
  );
  const tiktokStatus = useApiResource(
    storeId && launchFeatures.tiktok && (provider === "TIKTOK" || provider === "ALL") ? `tiktok-status:${storeId}` : null,
    () => getTikTokStatus(storeId!),
  );

  if (provider === "META") {
    return (
      <>
        <AdvertisingProviderScope provider={provider} />
        <AdsScreen />
      </>
    );
  }

  if (!store) return null;

  const metaConnected = connectedStatus(store.metaConnection?.status);
  const tiktokConnected = launchFeatures.tiktok && connectedStatus(tiktokStatus.data?.status ?? store.tiktokConnection?.status);
  const googleConnected = connectedStatus(googleStatus.data?.status);

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Advertising"
        title={provider === "ALL" ? "Paid-media overview" : provider === "TIKTOK" ? "TikTok performance" : "Google Ads performance"}
        description="Use one Stride workspace for provider evidence while keeping attribution, account scope, currency, and capability limitations truthful."
        actions={<Link className="secondary-button" href="/app/integrations">Manage integrations</Link>}
      />
      <AdvertisingNav />
      <AdvertisingProviderScope provider={provider} />

      {provider === "ALL" ? (
        <>
          <section className="v3-health-grid" aria-label="Advertising provider health">
            <ProviderHealth label="Meta" status={store.metaConnection?.status ?? "DISCONNECTED"} detail={metaConnected ? `Synced ${relativeTime(store.metaConnection?.lastSyncedAt)}` : "Not connected"} />
            {launchFeatures.tiktok ? <ProviderHealth label="TikTok" status={tiktokStatus.data?.status ?? store.tiktokConnection?.status ?? "DISCONNECTED"} detail={tiktokConnected ? `Synced ${relativeTime(tiktokStatus.data?.lastSyncedAt ?? store.tiktokConnection?.lastSyncedAt)}` : "Not connected"} /> : null}
            <ProviderHealth label="Google" status={googleStatus.data?.status ?? "DISCONNECTED"} detail={googleConnected ? `Last successful sync ${relativeTime(googleStatus.data?.lastSyncedAt)}` : googleStatus.loading ? "Reading connection" : "Not connected"} />
          </section>
          <StatePanel
            eyebrow="CROSS-PROVIDER READ CONTRACT"
            title="Provider health is ready; unified performance aggregation is waiting on the backend read contract."
            description="PR #129 freezes Google connection, sync, canonical hierarchy, and provider capabilities, but it does not expose a provider-neutral HTTP overview/list endpoint yet. Stride therefore does not sum Meta, TikTok, and Google conversion value in the browser or label it revenue."
            action={<button className="secondary-button" type="button" onClick={() => window.history.back()}>Back</button>}
          />
        </>
      ) : null}

      {provider === "TIKTOK" ? (
        tiktokStatus.loading ? <StatePanel eyebrow="TIKTOK" title="Reading TikTok status…" />
          : tiktokStatus.error ? <StatePanel tone="error" eyebrow="TIKTOK" title="TikTok status could not be loaded." description={tiktokStatus.error} action={<button className="secondary-button" type="button" onClick={() => void tiktokStatus.reload()}>Retry</button>} />
            : !tiktokConnected ? <StatePanel eyebrow="TIKTOK" title="TikTok Ads is not connected." description="Connect and select a TikTok advertiser before Stride can use its paid-media evidence." action={<Link className="primary-button" href="/app/integrations#tiktok-integration">Connect TikTok</Link>} />
              : <StatePanel eyebrow="TIKTOK" title="TikTok canonical evidence is connected." description="The backend has completed TikTok's provider-neutral canonical runtime cutover, but #129 still exposes the existing TikTok monitor rather than a frozen shared HTTP Campaign/Group/Ad API. Stride keeps that limitation explicit instead of client-filtering provider data." action={<Link className="primary-button" href="/app/ads/tiktok">Open current TikTok monitor</Link>} />
      ) : null}

      {provider === "GOOGLE_ADS" ? (
        googleStatus.loading ? <StatePanel eyebrow="GOOGLE ADS" title="Reading Google Ads status…" />
          : googleStatus.error ? <StatePanel tone="error" eyebrow="GOOGLE ADS" title="Google Ads status could not be loaded." description={googleStatus.error} action={<button className="secondary-button" type="button" onClick={() => void googleStatus.reload()}>Retry</button>} />
            : !googleConnected ? <StatePanel eyebrow="GOOGLE ADS" title="Google Ads is not connected." description="Connect Google Ads, choose client customer accounts, and run a sync before relying on provider evidence." action={<Link className="primary-button" href="/app/integrations#google-ads-integration">Connect Google Ads</Link>} />
              : <>
                <section className="v3-health-grid" aria-label="Google Ads data health">
                  <ProviderHealth label="Connection" status={googleStatus.data?.status ?? "DISCONNECTED"} detail={`${googleStatus.data?.selectedCustomerIds.length ?? 0} selected accounts`} />
                  <ProviderHealth label="Latest sync" status={googleStatus.data?.lastSyncStatus ?? "NOT RUN"} detail={`Last clean sync ${relativeTime(googleStatus.data?.lastSyncedAt)}`} />
                  <ProviderHealth label="Reach" status="UNAVAILABLE" detail="Period reach is not summed" />
                  <ProviderHealth label="PMax" status="SUPPORTED WITH LIMITS" detail="Asset Groups; no fabricated ads" />
                </section>
                <StatePanel eyebrow="GOOGLE ADS READ CONTRACT" title="Google data is synced, but the shared HTTP hierarchy read is not frozen yet." description="PR #129 writes Google Campaigns, Ad Groups/Asset Groups, Ads, assets, and daily metrics into canonical Advertising* tables. Until the backend exposes those provider-neutral reads to the frontend, this workspace does not invent Google rows, asset-level performance, reach, or product allocation." action={<Link className="secondary-button" href="/app/integrations#google-ads-integration">Review Google sync</Link>} />
              </>
      ) : null}
    </div>
  );
}

function ProviderHealth({ label, status, detail }: { label: string; status: string; detail: string }) {
  return (
    <div className="v3-health-item">
      <span>{label}</span>
      <StatusBadge status={status} />
      <small>{detail}</small>
    </div>
  );
}
