import { launchFeatures } from "@/shared/config/features";

const supportedPlatforms = launchFeatures.tiktok
  ? "Stride connects Shopify, Meta Ads, and TikTok Ads where provider access is enabled. Google account sign-in is authentication, not Google Ads integration."
  : "Stride connects Shopify and Meta Ads as the launch evidence sources. TikTok remains hidden until provider access and validation are enabled. Google account sign-in is authentication, not Google Ads integration.";

const attributionQuestion = launchFeatures.tiktok
  ? "Does Stride replace Meta or TikTok attribution with Shopify orders?"
  : "Does Stride replace Meta attribution with Shopify orders?";

const faqs = [
  ["Does Stride change my ad budgets automatically?", "No. Stride V1 is read-only decision support. Deterministic rules surface historical findings, evidence, limitations, and what may deserve investigation next; the merchant remains in control of every action."],
  ["Which platforms does Stride support?", supportedPlatforms],
  ["What does the decision engine actually do?", "Stride compares observed Shopify commerce truth, provider-attributed advertising evidence, deterministic Product × Ads mappings, optional trusted inventory evidence, and first-party Pixel behavior. It turns those historical signals into explainable risks, opportunities, and investigation ideas without claiming to predict future demand or causal lift."],
  ["Does Stride understand campaigns and individual creatives?", "Yes. The advertising workspace preserves provider hierarchy and evidence across campaigns, ad sets or ad groups, ads, and creatives, while Shopify outcomes remain a separate commerce source."],
  ["How does Stride know which product an ad promotes?", "Stride uses catalog relationships, promoted-object data, URLs, product and variant evidence, and merchant-confirmed mappings. Ambiguous or shared exposure remains visible instead of being silently divided or guessed."],
  ["Why is ROAS not enough?", "Provider ROAS can improve or weaken while Shopify product outcomes, inventory constraints, creative delivery, mapping quality, or data freshness tell a different part of the story. Stride keeps those evidence layers separate and exposes the limitations behind a conclusion."],
  ["What happens when there is not enough advertising data?", "Stride surfaces data-quality limitations and lowers evidence quality or confidence rather than fabricating a strong conclusion from a weak sample."],
  ["How does inventory affect recommendations?", "When inventory is explicitly marked trusted, Stride can use current stock and observed recent sales velocity as deterministic days-cover evidence. That is current-velocity runway, not a forecast of future demand or replenishment."],
  [attributionQuestion, "No. Shopify describes observed commerce truth. Ad platforms describe provider-attributed advertising outcomes. Stride compares the evidence while keeping those reporting semantics distinct."],
  ["Can Stride work with multiple Shopify locations?", "Yes. Shopify inventory is modeled by location so availability and inventory evidence can reflect the store structure that was synchronized from Shopify."],
  ["How often is data refreshed?", "Refresh timing depends on provider behavior, configured synchronization, and future plan entitlements. The product exposes freshness so merchants can see when evidence was last synchronized or materialized."],
  ["Can I disconnect my store or ad account?", "Provider authorization and data-handling behavior are documented in the product and legal/security surfaces. Provider-specific disconnect or revocation support depends on the integration workflow that is currently exposed."],
  ["Will Stride support automatic budget changes later?", "That is outside V1. Any future provider write capability would require separate implementation, explicit merchant opt-in, deterministic guardrails, auditability, and a clear manual override boundary."],
] as const;

export function FAQSection() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(([question, answer]) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };

  return (
    <section id="faq" className="nl-faq" data-track-view="faq_view">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} />
      <div className="container-landing nl-faq-grid">
        <header className="nl-section-head">
          <p className="landing-kicker landing-kicker-green"><i /> FAQ</p>
          <h2>The questions worth answering before you connect data.</h2>
          <p>Stride touches commerce and paid-acquisition evidence, so the source boundaries and merchant-control model should be clear before a merchant authorizes anything.</p>
        </header>
        <div className="nl-faq-list">
          {faqs.map(([question, answer]) => (
            <details key={question}>
              <summary><span>{question}</span><b aria-hidden="true">+</b></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
