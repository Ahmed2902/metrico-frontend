import Link from "next/link";

export const metadata = { title: "Advertising authorization returned", robots: { index: false, follow: false } };

export default function Page() {
  return <main className="min-h-screen bg-[#fafaf8] px-5 py-20 text-[#202124] sm:px-6 md:py-28">
    <section className="mx-auto max-w-xl rounded-[20px] border border-[#d9d9d4] bg-white p-7 md:p-10">
      <p className="text-sm font-semibold text-[#4668d8]">Connection returned</p>
      <h1 className="mt-5 text-4xl font-semibold tracking-[-0.045em]">Return to Metrico in Shopify.</h1>
      <p className="mt-6 text-base leading-7 text-[#595d64]">Advertising authorization has returned. Close this tab, then refresh the connection status in Metrico to verify the result and select your advertising accounts.</p>
      <Link className="mt-8 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#202124] px-6 text-sm font-semibold !text-white transition-colors hover:bg-[#34363a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4668d8] focus-visible:ring-offset-2" href="https://admin.shopify.com" target="_top">Open Shopify Admin</Link>
    </section>
  </main>;
}
