import { IntegrationsScreen } from "@/modules/integrations/components/IntegrationsScreen";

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
    <IntegrationsScreen
      oauthReturn={{
        shopify: value("shopify") === "connected",
        meta: value("meta") === "connected",
        tiktok: value("tiktok") === "connected",
        storeId: value("storeId"),
        shop: value("shop"),
        onboarding: value("onboarding") === "1",
      }}
    />
  );
}
