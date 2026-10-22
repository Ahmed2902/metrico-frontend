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

  return (
    <IntegrationsWorkspace
      oauthReturn={{
        shopify: value("shopify") === "connected",
        tiktok: value("tiktok") === "connected",
        tiktokError: value("tiktok") === "error" ? value("tiktokError") ?? "TIKTOK_OAUTH_FAILED" : undefined,
        storeId: value("storeId"),
        shop: value("shop"),
        onboarding: value("onboarding") === "1",
      }}
    />
  );
}
