import { IntegrationsWorkspace } from "@/modules/integrations/components/IntegrationsWorkspace";

export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const value = (key: string) => {
    const entry = query[key];
    return Array.isArray(entry) ? entry[0] : entry;
  };
  const googleAdsReturn = value("provider") === "GOOGLE_ADS";
  const googleAdsStatus = googleAdsReturn ? value("status") : undefined;

  return (
    <IntegrationsWorkspace
      oauthReturn={{
        shopify: value("shopify") === "connected",
        meta: value("meta") === "connected",
        tiktok: value("tiktok") === "connected",
        googleAds: googleAdsStatus === "connected",
        metaError:
          value("meta") === "error"
            ? (value("metaError") ?? "META_OAUTH_FAILED")
            : undefined,
        tiktokError:
          value("tiktok") === "error"
            ? (value("tiktokError") ?? "TIKTOK_OAUTH_FAILED")
            : undefined,
        googleAdsError:
          googleAdsStatus === "error"
            ? (value("code") ?? "GOOGLE_ADS_OAUTH_FAILED")
            : undefined,
        storeId: value("storeId"),
        shop: value("shop"),
        onboarding: value("onboarding") === "1",
      }}
    />
  );
}
