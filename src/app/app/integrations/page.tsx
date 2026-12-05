import { ConnectionsHub } from "@/modules/connections/ConnectionsHub";
import { apiBaseUrl } from "@/shared/lib/api-url";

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
    <ConnectionsHub
      endpoint={`${apiBaseUrl()}/mcp`}
      requestId={typeof query.request_id === "string" ? query.request_id : ""}
      oauthReturn={{
        shopify: value("shopify") === "connected",
        tiktok: value("tiktok") === "connected",
        tiktokError: value("tiktok") === "error" ? value("tiktokError") ?? "TIKTOK_OAUTH_FAILED" : undefined,
        // The backend returns `provider=GOOGLE_ADS&status=connected|error&code=...`.
        google: value("provider") === "GOOGLE_ADS" && value("status") === "connected",
        googleError: value("provider") === "GOOGLE_ADS" && value("status") === "error"
          ? value("code") ?? "GOOGLE_ADS_OAUTH_FAILED"
          : undefined,
        storeId: value("storeId"),
        shop: value("shop"),
        onboarding: value("onboarding") === "1",
      }}
    />
  );
}
