import Link from "next/link";

const faqs = [
  ["Does Metrico include server-side tracking?", "Yes. Metrico supports Meta Conversions API (CAPI), TikTok Events API and Google server-side purchase delivery. Meta and TikTok can also receive consented product, cart and checkout events when enabled. You connect the destination and choose what to share; delivery requires customer consent and the channel’s permissions."],
  ["What does Metrico connect?", "Metrico connects your Shopify store with supported advertising channels. The public product currently covers supported Meta Ads, TikTok Ads, and Google Ads capabilities when those integrations are enabled and authorized."],
  ["What does Metrico help me review?", "Metrico helps you review products, campaigns, supported creatives, Product × Ads relationships, and inventory context where the required data is available."],
  ["Does Metrico change my campaigns automatically?", "No. Metrico is a review and recommendation workspace. Campaign changes remain under merchant control."],
  ["How does setup work?", "Install Metrico through Shopify, connect the supported advertising accounts you want to use, then review the available commerce and advertising views inside Metrico."],
  ["How is billing handled?", "Metrico is moving through the Shopify app flow. The public pricing catalog currently lists Essentials and Pro, with eligible stores receiving a Shopify-confirmed 14-day trial with Pro features. Billing and subscription handling are presented through the Shopify app flow."],
  ["Does every ad channel expose the same data?", "No. Provider capabilities differ. Metrico only presents channel-specific views that the connected provider and current product support."],
] as const;

export function FAQSection() {
  return (
    <section id="faq" className="bg-white px-5 py-20 text-[#24282d] sm:px-6 md:py-24" data-track-view="faq_view">
      <div className="mx-auto grid max-w-[1180px] gap-12 lg:grid-cols-[0.72fr_1.28fr] lg:gap-20">
        <div>
          <h2 className="max-w-md text-3xl font-semibold leading-[1.2] tracking-[-0.04em] sm:text-4xl">Questions worth answering before you install.</h2>
          <p className="mt-6 max-w-md text-lg leading-8 text-[#696d75]">Setup, channels, recommendations, and billing—without turning the homepage into documentation.</p>
          <Link className="mt-8 inline-flex text-sm font-semibold text-[#555a64] underline decoration-[#b8bbc1] underline-offset-4 transition-colors hover:text-[#24282d]" href="/faq">See every question</Link>
        </div>

        <div className="border-t border-[#dedfe2]">
          {faqs.map(([question, answer]) => (
            <details className="group border-b border-[#dedfe2]" key={question}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg font-semibold tracking-[-0.02em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#355cde] focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
                <span>{question}</span>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[#d7d9dd] text-[#858990] transition-all duration-300 group-open:rotate-45 group-open:bg-[#f3f4f8]" aria-hidden="true">+</span>
              </summary>
              <p className="max-w-2xl pb-7 pr-10 text-base leading-7 text-[#676b73]">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
