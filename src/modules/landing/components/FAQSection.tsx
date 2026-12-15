import Link from "next/link";

const faqs = [
  ["Does Metrico send purchases to my ad platforms?", "Yes, to TikTok and Meta. After you connect the account, choose a pixel and turn on live sharing, Metrico can send server-side Purchase events backed by Shopify orders. Delivery depends on the matching evidence available and on each platform accepting the event."],
  ["What does Metrico connect?", "Shopify, plus read-only reporting from Meta Ads, TikTok Ads and Google Ads (Beta). Meta Ads access is currently a beta that is turned on by invitation. Metrico never changes your campaigns."],
  ["Which couriers and payment gateways work with Metrico?", "Bosta, Paymob and Kashier are available to every store in beta. Amounts reported by gateways are shown as reported and marked Unverified until you have checked them against your own statements."],
  ["What does Metrico help me review?", "Your profit by line, stock and days of cover, campaign results, and where visitors leave your storefront, wherever the data needed is available."],
  ["Does Metrico change my campaigns automatically?", "No. Metrico is a review and recommendation workspace. Campaign changes stay under your control."],
  ["How is billing handled?", "Shopify handles app billing. The plans are Essentials and Pro, and eligible stores get a Shopify-confirmed 14-day trial of the plan they pick."],
  ["Can Metrico guarantee my products appear in AI shopping results?", "No. Metrico checks synchronized Shopify product content and reports identifiable AI referral visits where evidence exists. It cannot guarantee rankings, mentions or recommendations."],
] as const;

export function FAQSection() {
  return (
    <section id="faq" className="lp-faq" data-track-view="faq_view">
      <div className="lp-container lp-faq-grid">
        <div data-reveal>
          <p className="lp-eyebrow">03 — FAQ</p>
          <h2>Questions worth answering before you install.</h2>
          <Link className="lp-textlink" href="/faq">See every question <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="lp-faq-list" data-reveal>
          {faqs.map(([question, answer]) => (
            <details key={question}>
              <summary><span>{question}</span><span className="lp-faq-plus" aria-hidden="true" /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
