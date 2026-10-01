import Link from "next/link";

const faqs = [
  ["What does Stride connect?", "Stride connects your Shopify store with supported advertising channels. The public product currently covers supported Meta Ads, TikTok Ads, and Google Ads capabilities when those integrations are enabled and authorized."],
  ["What does Stride help me review?", "Stride helps you review products, campaigns, supported creatives, Product × Ads relationships, and inventory context where the required data is available."],
  ["Does Stride change my campaigns automatically?", "No. Stride is a review and recommendation workspace. Campaign changes remain under merchant control."],
  ["How does setup work?", "Install Stride through Shopify, connect the supported advertising accounts you want to use, then review the available commerce and advertising views inside Stride."],
  ["How is billing handled?", "Stride is moving through the Shopify app flow. The public pricing catalog currently lists Essentials and Pro, with new stores starting on a 14-day Pro trial. Billing and subscription handling are presented through the Shopify app flow."],
  ["Does every ad channel expose the same data?", "No. Provider capabilities differ. Stride only presents channel-specific views that the connected provider and current product support."],
] as const;

export function FAQSection() {
  return (
    <section id="faq" className="border-t border-[#e5e5e1] bg-white py-20 text-[#202124] md:py-28" data-track-view="faq_view">
      <div className="mx-auto grid max-w-[1240px] gap-12 px-5 sm:px-6 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20 lg:px-8">
        <div>
          <p className="text-sm font-semibold text-[#4668d8]">FAQ</p>
          <h2 className="mt-5 text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">Questions before you install.</h2>
          <p className="mt-5 max-w-md text-lg leading-8 text-[#595d64]">Short answers about channels, setup, recommendations, and billing.</p>
          <Link className="mt-7 inline-flex text-sm font-semibold text-[#4668d8] hover:text-[#3655bd]" href="/faq">See all questions →</Link>
        </div>
        <div className="border-t border-[#d9d9d4]">
          {faqs.map(([question, answer]) => (
            <details className="group border-b border-[#d9d9d4] py-1" key={question}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg font-semibold tracking-[-0.02em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4668d8] focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
                <span>{question}</span><span className="text-[#9a9ca1] transition-transform group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="max-w-2xl pb-7 pr-10 text-base leading-7 text-[#595d64]">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
