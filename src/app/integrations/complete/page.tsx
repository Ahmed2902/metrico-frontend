import Link from "next/link";

export const metadata = { title: "Advertising authorization returned", robots: { index: false, follow: false } };

const FAILURE_HELP: Record<string, string> = {
  GOOGLE_ADS_OAUTH_DENIED: "Google access was cancelled, so nothing was connected.",
  GOOGLE_ADS_SCOPE_REQUIRED: "Google did not grant every permission Metrico needs. Reconnect and keep all requested permissions ticked.",
  GOOGLE_ADS_CUSTOMER_ACCESS_REQUIRED: "That Google account has no Google Ads account Metrico can read. Sign in with the Google user that has access to your Google Ads account.",
  GOOGLE_ADS_API_ACCESS_NOT_APPROVED: "Google has not approved Metrico's API access for this project yet.",
  GOOGLE_ADS_BAD_STATE: "The connection attempt expired. Start it again from Metrico.",
  PLAN_AD_CHANNEL_LIMIT: "Your plan includes one advertising channel. Upgrade to connect another.",
  PLAN_CHANNEL_SELECTION_REQUIRED: "Your plan includes one advertising channel. Choose which channel to keep first.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ shop?: string | string[]; status?: string | string[]; code?: string | string[] }> }) {
  const { shop, status, code } = await searchParams;
  // A failure notice is safe to show from the query string; success is never claimed here because
  // query parameters cannot prove a connection. Metrico verifies the real status on its own page.
  const failureCode = status === "error" && typeof code === "string" && /^[A-Z0-9_]{3,64}$/.test(code) ? code : null;
  // Navigation only: query parameters never authenticate a merchant or select
  // an API tenant. Shopify authenticates the store when the app is opened.
  const shopSlug = typeof shop === "string" && /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop)
    ? shop.slice(0, -".myshopify.com".length)
    : null;
  const apiKey = process.env.NEXT_PUBLIC_SHOPIFY_API_KEY;
  const returnUrl = shopSlug
    ? `https://admin.shopify.com/store/${shopSlug}${apiKey && /^[a-zA-Z0-9-]+$/.test(apiKey) ? `/apps/${apiKey}` : ""}`
    : null;
  return <main className="min-h-screen bg-[#fafaf8] px-5 py-20 text-[#202124] sm:px-6 md:py-28">
    <section className="mx-auto max-w-xl rounded-[20px] border border-[#d9d9d4] bg-white p-7 md:p-10">
      <p className="text-sm font-semibold text-[#4668d8]">Connection returned</p>
      <h1 className="mt-5 text-4xl font-semibold tracking-[-0.045em]">Return to Metrico in Shopify.</h1>
      {failureCode ? <p role="alert" className="mt-6 rounded-lg border border-[#e5c9c9] bg-[#fdf3f3] p-4 text-sm leading-6 text-[#7a2b2b]">{FAILURE_HELP[failureCode] ?? "The connection could not be completed. Start it again from Metrico, or contact support if it keeps happening."}</p> : null}
      <p className="mt-6 text-base leading-7 text-[#595d64]">Advertising authorization has returned. Close this tab, then refresh the connection status in Metrico to verify the result and select your advertising accounts.</p>
      {returnUrl ? <Link className="mt-8 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#202124] px-6 text-sm font-semibold !text-white transition-colors hover:bg-[#34363a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4668d8] focus-visible:ring-offset-2" href={returnUrl} target="_top">Return to your store</Link> : <p className="mt-8 text-sm leading-6 text-[#595d64]">Return to the Shopify tab where you started this connection. This page does not have a verified store destination.</p>}
    </section>
  </main>;
}
