"use client";

import Link from "next/link";
import { getGoogleAdsStatus } from "@/modules/advertising/advertising.api";
import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { relativeTime } from "@/shared/lib/format";

export function GoogleAdsDataQualityPanel() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const status = useApiResource(
    storeId ? `google-ads-status:${storeId}` : null,
    () => getGoogleAdsStatus(storeId!),
  );

  if (!store) return null;

  return (
    <section className="v1-data-surface" aria-labelledby="google-data-quality-title">
      <div className="v1-data-toolbar">
        <div>
          <span>GOOGLE ADS</span>
          <h2 id="google-data-quality-title">Provider data availability</h2>
        </div>
        <StatusBadge status={status.data?.status ?? (status.loading ? "CHECKING" : "DISCONNECTED")} />
      </div>

      {status.loading ? <StatePanel eyebrow="GOOGLE ADS" title="Checking Google Ads availability…" /> : null}
      {status.error ? <StatePanel tone="error" eyebrow="GOOGLE ADS" title="Google Ads availability could not be checked." description={status.error} action={<button className="secondary-button" type="button" onClick={() => void status.reload()}>Retry</button>} /> : null}
      {!status.loading && !status.error && !status.data ? <StatePanel eyebrow="DISCONNECTED SOURCE" title="Google Ads is not connected." description="No Google provider evidence can contribute until an owner/admin connects Google Ads and selects client customer accounts." action={<Link className="primary-button" href="/app/integrations#google-ads-integration">Connect Google Ads</Link>} /> : null}

      {status.data ? (
        <div className="grid gap-3">
          {status.data.status === "REAUTH_REQUIRED" ? <StatePanel tone="warning" eyebrow="ACCESS" title="Google Ads must be reauthorized." description="Provider reads cannot refresh until the OAuth grant is repaired." action={<Link className="secondary-button" href="/app/integrations#google-ads-integration">Repair access</Link>} /> : null}
          {status.data.status === "ACTIVE" && status.data.selectedCustomerIds.length === 0 ? <StatePanel tone="warning" eyebrow="ACCOUNT SELECTION" title="No Google Ads client account is selected." description="Manager/MCC accounts are hierarchy context only. Select at least one client customer before syncing analytics evidence." action={<Link className="secondary-button" href="/app/integrations#google-ads-integration">Choose accounts</Link>} /> : null}
          {status.data.lastSyncStatus === "PARTIAL" ? <StatePanel tone="warning" eyebrow="PARTIAL SYNC" title="The latest Google Ads sync is incomplete." description={status.data.lastSyncError ?? "Some selected accounts or windows did not refresh. Stride keeps the previous last-successful-sync timestamp."} action={<Link className="secondary-button" href="/app/integrations#google-ads-integration">Review sync</Link>} /> : null}
          {status.data.lastSyncStatus === "FAILED" ? <StatePanel tone="error" eyebrow="FAILED SYNC" title="The latest Google Ads sync failed." description={status.data.lastSyncError ?? "Google Ads evidence was not refreshed by the latest run."} action={<Link className="secondary-button" href="/app/integrations#google-ads-integration">Retry from Connections</Link>} /> : null}
          {status.data.status === "ACTIVE" && status.data.selectedCustomerIds.length > 0 && status.data.lastSyncStatus === "SUCCEEDED" ? <StatePanel tone="success" eyebrow="SOURCE HEALTH" title="Google Ads is connected and the latest sync succeeded." description={`Last successful sync ${relativeTime(status.data.lastSyncedAt)} across ${status.data.selectedCustomerIds.length} selected client account${status.data.selectedCustomerIds.length === 1 ? "" : "s"}.`} /> : null}

          <div className="grid gap-3 md:grid-cols-2">
            <StatePanel eyebrow="PERFORMANCE MAX" title="Product allocation can remain shared/unmapped." description="Stride does not divide PMax/Shopping spend among products until trustworthy listing-group or Merchant Center evidence supports that allocation." />
            <StatePanel eyebrow="METRIC CAPABILITY" title="Unavailable Google metrics remain unavailable." description="Period reach is not summed, and stable Google asset entities do not imply normalized asset-level delivery performance." />
          </div>
        </div>
      ) : null}
    </section>
  );
}
