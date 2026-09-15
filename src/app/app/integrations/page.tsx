import { IntegrationsScreen } from "@/modules/integrations/components/IntegrationsScreen";
import { PageHeader } from "@/shared/components/ui/PageHeader";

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
    <div className="grid gap-5 [&>.feature-page>.page-header]:hidden">
      <PageHeader
        eyebrow="Workspace infrastructure"
        title="Integrations"
        description="Connect Shopify business truth, Meta paid-media evidence and Stride Pixel first-party behavior. Each source keeps its own meaning and health state."
      />
      <IntegrationsScreen
        oauthReturn={{
          shopify: value("shopify") === "connected",
          meta: value("meta") === "connected",
          tiktok: value("tiktok") === "connected",
          metaError: value("meta") === "error" ? value("metaError") ?? "META_OAUTH_FAILED" : undefined,
          tiktokError: value("tiktok") === "error" ? value("tiktokError") ?? "TIKTOK_OAUTH_FAILED" : undefined,
          storeId: value("storeId"),
          shop: value("shop"),
          onboarding: value("onboarding") === "1",
        }}
      />
    </div>
  );
}
