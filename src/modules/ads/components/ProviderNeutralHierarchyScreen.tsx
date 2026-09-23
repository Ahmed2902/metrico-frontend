"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getGoogleAdsStatus, getTikTokStatus } from "@/modules/advertising/advertising.api";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { launchFeatures } from "@/shared/config/features";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { AdvertisingNav } from "./AdvertisingNav";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "./AdvertisingProviderScope";
import { MetaHierarchyScreen } from "./MetaHierarchyScreen";

export type ProviderNeutralHierarchyLevel = "campaigns" | "groups" | "ads" | "assets";

const copy: Record<ProviderNeutralHierarchyLevel, { title: string; description: string }> = {
  campaigns: { title: "Campaigns", description: "Provider campaigns with account, currency, delivery, attribution, and comparison context." },
  groups: { title: "Groups", description: "Ad Sets, Ad Groups, and Performance Max Asset Groups in one provider-aware workspace." },
  ads: { title: "Ads", description: "Provider ad entities where the campaign type exposes a truthful Ad level." },
  assets: { title: "Creatives / Assets", description: "Creative or asset evidence only where the provider exposes stable, supported capability." },
};

const metaLevel: Record<ProviderNeutralHierarchyLevel, "campaigns" | "adsets" | "ads" | "creatives"> = {
  campaigns: "campaigns",
  groups: "adsets",
  ads: "ads",
  assets: "creatives",
};

export function ProviderNeutralHierarchyScreen({ level }: { level: ProviderNeutralHierarchyLevel }) {
  const searchParams = useSearchParams();
  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const googleStatus = useApiResource(
    storeId && provider === "GOOGLE_ADS" ? `google-ads-status:${storeId}` : null,
    () => getGoogleAdsStatus(storeId!),
  );
  const tiktokStatus = useApiResource(
    storeId && launchFeatures.tiktok && provider === "TIKTOK" ? `tiktok-status:${storeId}` : null,
    () => getTikTokStatus(storeId!),
  );

  if (provider === "META") {
    return (
      <>
        <AdvertisingProviderScope provider={provider} />
        <MetaHierarchyScreen level={metaLevel[level]} />
      </>
    );
  }

  if (!store) return null;
  const scope = copy[level];

  return (
    <div className="feature-page">
      <PageHeader eyebrow="Advertising" title={scope.title} description={scope.description} actions={<Link className="secondary-button" href="/app/integrations">Manage integrations</Link>} />
      <AdvertisingNav />
      <AdvertisingProviderScope provider={provider} />

      {provider === "ALL" ? (
        <StatePanel eyebrow="PROVIDER SCOPE" title={`Choose a provider to inspect ${scope.title.toLowerCase()}.`} description="The frozen #129 HTTP API does not yet expose one paginated cross-provider hierarchy endpoint. Stride will not merge provider rows in the browser or fetch entire datasets just to simulate one." />
      ) : null}

      {provider === "TIKTOK" ? (
        tiktokStatus.loading ? <StatePanel eyebrow="TIKTOK" title="Reading TikTok connection…" />
          : tiktokStatus.error ? <StatePanel tone="error" eyebrow="TIKTOK" title="TikTok status could not be loaded." description={tiktokStatus.error} />
            : tiktokStatus.data?.status !== "ACTIVE" ? <StatePanel eyebrow="TIKTOK" title="TikTok Ads is not ready for this workspace." description="Connect TikTok and select advertiser accounts first." action={<Link className="primary-button" href="/app/integrations#tiktok-integration">Review TikTok integration</Link>} />
              : level === "assets" ? <StatePanel eyebrow="TIKTOK CAPABILITY" title="TikTok creative analytics are not exposed yet." description="The provider-neutral backend explicitly marks TikTok creative-level normalized analytics unsupported. Stride does not manufacture creative rows or asset performance." />
                : <StatePanel eyebrow="TIKTOK HTTP READ" title={`${scope.title} are canonical in the backend, but the shared frontend read endpoint is not frozen yet.`} description="PR #128 completed TikTok canonical runtime reads internally. PR #129 still does not expose that provider-neutral hierarchy through the public analytics HTTP routes, so this screen waits rather than adding a client-side data fork." action={<Link className="secondary-button" href="/app/ads/tiktok">Open current TikTok monitor</Link>} />
      ) : null}

      {provider === "GOOGLE_ADS" ? (
        googleStatus.loading ? <StatePanel eyebrow="GOOGLE ADS" title="Reading Google Ads connection…" />
          : googleStatus.error ? <StatePanel tone="error" eyebrow="GOOGLE ADS" title="Google Ads status could not be loaded." description={googleStatus.error} />
            : googleStatus.data?.status !== "ACTIVE" ? <StatePanel eyebrow="GOOGLE ADS" title="Google Ads is not ready for this workspace." description="Connect Google Ads, select client accounts, and complete a sync first." action={<Link className="primary-button" href="/app/integrations#google-ads-integration">Review Google Ads integration</Link>} />
              : <GoogleHierarchyLimitation level={level} />
      ) : null}
    </div>
  );
}

function GoogleHierarchyLimitation({ level }: { level: ProviderNeutralHierarchyLevel }) {
  const levelSpecific = level === "groups"
    ? "Google groups include normal Ad Groups and Performance Max Asset Groups. Asset Groups must remain visibly distinct from normal Ad Groups."
    : level === "ads"
      ? "Standard Google campaigns can expose Ads, but Performance Max does not have a normal Ad entity and must never receive fabricated rows."
      : level === "assets"
        ? "Stable Google assets can exist without normalized asset-level delivery metrics, and PMax asset relationships are many-to-many."
        : "Google campaigns are already projected into canonical AdvertisingCampaign rows.";
  return (
    <StatePanel
      eyebrow="GOOGLE ADS HTTP READ"
      title="Synced Google hierarchy exists, but #129 does not expose the shared paginated frontend read yet."
      description={`${levelSpecific} The UI therefore keeps this workspace truthful and does not query private schema details or build an alternate Google-only dashboard.`}
      action={<Link className="secondary-button" href="/app/integrations#google-ads-integration">Review Google sync</Link>}
    />
  );
}
