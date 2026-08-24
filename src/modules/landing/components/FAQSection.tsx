const faqs = [
  ["Does Northstar change my ad budgets automatically?", "No. Recommendations are read-only by default. Northstar AI can explain what should change and why, while the merchant remains in control of the action."],
  ["Which platforms does Northstar support?", "Northstar connects Shopify, Meta Ads, and TikTok Ads so store performance, inventory, campaigns, ads, and creatives can be understood in the same decision layer."],
  ["What does the AI actually do?", "Northstar AI reads the connected store and ad signals together, identifies the constraint or opportunity, and turns the analysis into a clear next move such as scale, protect, reduce, refresh, or test. The supporting evidence remains available when you want to inspect the reasoning."],
  ["Does Northstar understand campaigns and individual creatives?", "Yes. The product model reasons across accounts, campaigns, ad sets or ad groups, ads, creatives, spend, conversions, objectives, optimization, and the products those ads promote."],
  ["How does Northstar know which product an ad promotes?", "Northstar uses catalog relationships, promoted-object data, URLs, product and variant evidence, and merchant-confirmed mappings. Ambiguous mappings should remain visible instead of being silently guessed."],
  ["Why is ROAS not enough?", "ROAS can look strong while the promoted product is about to run out, the creative is getting tired, the campaign signal is unstable, or the product mapping is uncertain. Northstar AI keeps those conditions in the decision instead of judging one metric alone."],
  ["What happens when there is not enough advertising data?", "Northstar lowers confidence, recommends a smaller test, or asks for more data instead of forcing SCALE or PAUSE from a weak sample."],
  ["How does inventory affect recommendations?", "Inventory runway, recent sales velocity, safety constraints, and replenishment timing can make an otherwise efficient campaign a poor place for additional spend. Inventory is a constraint in the decision, not the entire product."],
  ["Does Northstar replace Meta or TikTok attribution with Shopify orders?", "No. Shopify describes observed commerce truth. Ad platforms describe attributed advertising outcomes. Northstar compares both while keeping their reporting semantics distinct."],
  ["Can Northstar work with multiple Shopify locations?", "Yes. Shopify inventory is modeled by location so availability and fulfillment context can be evaluated at the level the store actually operates."],
  ["How often is data refreshed?", "Refresh frequency depends on provider limits and plan entitlements. The product should always show data freshness so a recommendation is not presented from stale evidence."],
  ["Can I disconnect my store or ad account?", "Yes. Provider access and data-handling controls are part of the integration model, with security and data information documented separately."],
  ["Will Northstar support automatic budget changes later?", "Potentially, but only behind explicit merchant opt-in and deterministic guardrails such as change limits, cooldowns, confidence requirements, audit history, rollback, and manual override."],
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
          <p>Northstar AI touches commerce and paid acquisition, so product boundaries should be clear before a merchant authorizes anything.</p>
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
