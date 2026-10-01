import Link from "next/link";
export const metadata = { title: "Advertising authorization returned", robots: { index: false, follow: false } };
export default function Page() {
  return <main className="min-h-screen bg-[#09090b] px-6 py-24 text-white"><section className="mx-auto max-w-xl">
    <h1 className="text-4xl font-semibold">Return to Stride in Shopify.</h1>
    <p className="mt-6 text-zinc-400">Advertising authorization has returned. Close this tab, then refresh the connection status in Stride to verify the result and select your advertising accounts.</p>
    <Link className="secondary-button mt-8" href="https://admin.shopify.com" target="_top">Open Shopify Admin</Link>
  </section></main>;
}
