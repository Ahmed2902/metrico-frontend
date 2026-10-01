const faqs = [
  ["Does Stride change my ad budgets automatically?", "No. Stride V1 is read-only decision support. Deterministic rules surface historical findings, concrete evidence, limitations, and what may deserve investigation next; the merchant remains in control of every action."],
  ["Which platforms does Stride support?", "Stride connects Shopify commerce truth with supported paid-media evidence from Meta Ads, TikTok Ads, and Google Ads where the relevant provider access is enabled and configured. Provider-specific capabilities can differ, so Stride leaves unsupported parity unavailable instead of inventing equivalent metrics or entities."],
  ["What is the difference between Essentials and Pro?", "Essentials is the complete one-channel product: one Shopify store, one supported paid-media channel, Stride Pixel, Session Explorer, Product × Ads, intelligence, read-only MCP, and up to 10 current recommendations. Pro adds all supported paid channels, cross-channel intelligence, Visitor Journeys, advanced Attribution Paths, multi-channel server-side purchase conversions, and up to 50 current recommendations."],
  ["What does the decision engine actually do?", "Stride compares observed Shopify commerce truth, provider-attributed advertising evidence, deterministic Product × Ads mappings, inventory evidence, and first-party Pixel behavior. It turns those historical signals into explainable risks, opportunities, and investigation ideas without claiming to predict future demand or causal lift."],
  ["Does Stride understand campaigns and individual creatives?", "Yes where the connected provider exposes that evidence. The advertising workspace preserves provider hierarchy across campaigns, ad sets or ad groups, ads, and supported creative or asset evidence, while Shopify outcomes remain a separate commerce source."],
  ["How does Stride know which product an ad promotes?", "Stride uses catalog relationships, promoted-object data, URLs, product and variant evidence, and merchant-confirmed mappings. Ambiguous or shared exposure remains visible instead of being silently divided or guessed."],
  ["Why is ROAS not enough?", "Provider ROAS can improve or weaken while Shopify product outcomes, inventory constraints, creative delivery, mapping coverage, or data freshness tell a different part of the story. Stride keeps those evidence layers separate and exposes the limitations behind a conclusion."],
  ["What happens when required data is missing?", "Stride does not turn unknown evidence into zero or manufacture a definitive recommendation from incompatible inputs. The affected metric, comparison, or recommendation remains unavailable or carries the concrete limitation the merchant needs to inspect."],
  ["How does inventory affect recommendations?", "When inventory is available, Stride can use current stock and observed recent sales velocity as deterministic runway evidence. That is current-velocity context, not a forecast of future demand or replenishment."],
  ["Does Stride replace ad-platform attribution with Shopify orders?", "No. Shopify describes observed commerce truth. Meta, TikTok, and Google describe provider-attributed advertising outcomes according to their own reporting semantics. Stride compares the evidence while keeping those sources distinct."],
  ["Does Stride support server-side purchase conversions?", "Stride can deliver eligible Shopify-backed Purchase conversions to supported Meta, TikTok, and Google destinations when configured. Essentials is limited to its selected paid channel; Pro can use configured supported channels. Shopify orders remain purchase truth and consent boundaries are preserved."],
  ["Can I use Stride with an AI assistant?", "Stride includes a read-only MCP advisor surface for supported external AI clients. It can expose Stride business intelligence within the active plan's permissions without giving the external assistant generic database access or campaign-write controls."],
  ["Can Stride work with multiple Shopify locations?", "Yes. Shopify inventory is modeled by location so availability and inventory evidence can reflect the store structure synchronized from Shopify."],
  ["How often is data refreshed?", "Refresh timing depends on provider behavior and configured synchronization. Stride exposes freshness so merchants can see when commerce, paid-media, and derived evidence was last synchronized or materialized."],
  ["Can I disconnect my store or ad account?", "Provider authorization and data-handling behavior are documented in the product and legal/security surfaces. Available disconnect or revocation controls follow the integration workflow exposed for that provider."],
  ["Will Stride support automatic budget changes later?", "Automatic campaign mutation is outside V1. Any future provider write capability would require separate implementation, explicit merchant opt-in, deterministic guardrails, auditability, and a clear manual override boundary."],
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
          <p>Stride touches commerce, paid-media, storefront behavior, and conversion evidence, so the source boundaries and merchant-control model should be clear before a merchant authorizes anything.</p>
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
