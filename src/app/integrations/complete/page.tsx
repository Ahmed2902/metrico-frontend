import Link from "next/link";

export const metadata = { title: "Advertising authorization returned", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ shop?: string | string[] }> }) {
  const { shop } = await searchParams;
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
      <p className="mt-6 text-base leading-7 text-[#595d64]">Advertising authorization has returned. Close this tab, then refresh the connection status in Metrico to verify the result and select your advertising accounts.</p>
      {returnUrl ? <Link className="mt-8 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#202124] px-6 text-sm font-semibold !text-white transition-colors hover:bg-[#34363a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4668d8] focus-visible:ring-offset-2" href={returnUrl} target="_top">Return to your store</Link> : <p className="mt-8 text-sm leading-6 text-[#595d64]">Return to the Shopify tab where you started this connection. This page does not have a verified store destination.</p>}
    </section>
  </main>;
}
