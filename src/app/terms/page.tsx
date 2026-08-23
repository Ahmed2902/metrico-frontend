import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";

export const metadata: Metadata = { title: "Terms", description: "Northstar product terms and preview-feature boundaries." };

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Terms"
      title="Clear product boundaries, clear merchant control."
      intro="These terms describe the operating expectations for Northstar accounts, connected commerce data, previews, recommendations, and merchant responsibility."
      callout={<>These terms are a commercial product draft, not a substitute for counsel. Final liability, payment, governing-law, tax, and dispute terms should be reviewed before charging customers.</>}
    >
      <section><h2>Using Northstar</h2><p>You may use Northstar only with accounts, stores, and provider connections you are authorized to manage. You are responsible for the accuracy of information you submit and for keeping account credentials secure.</p></section>
      <section><h2>Connected providers</h2><p>Northstar depends on third-party platforms such as Shopify and, when enabled, Meta. Provider availability, APIs, scopes, rate limits, and policies can change independently of Northstar. You are responsible for complying with the terms of the providers you connect.</p></section>
      <section><h2>Preview features</h2><p>Features labeled Preview, Soon, Beta, or similar are not represented as fully available production capabilities. Marketing examples that combine Shopify and Meta data are illustrative until the corresponding Meta provider sync and recommendation pipeline is live for the merchant.</p></section>
      <section><h2>Recommendations</h2><p>Northstar can surface forecasts, risk estimates, and recommendations. They are decision-support outputs, not guarantees of revenue, inventory availability, ad performance, or future demand. Merchants remain responsible for commercial decisions and for reviewing the evidence behind a recommendation before acting.</p></section>
      <section><h2>No silent budget changes</h2><p>The product is designed around read-only recommendations by default. Northstar will not silently change advertising budgets or provider settings. Any future action-taking feature should require explicit merchant authorization and clearly identify what it can change.</p></section>
      <section><h2>Service changes and availability</h2><p>Northstar may improve, add, remove, or modify features as the product evolves. We aim to communicate material changes that affect connected data or merchant workflows. Temporary interruptions can occur during maintenance, provider incidents, or infrastructure failures.</p></section>
      <section><h2>Acceptable use</h2><p>You may not use Northstar to access stores you do not control, interfere with the service, bypass security controls, abuse provider APIs, or use the product in violation of applicable law or provider policy.</p></section>
      <section><h2>Account termination</h2><p>You may stop using the service and disconnect integrations. Northstar may suspend access when necessary to protect the service, other users, connected providers, or to address material violations of these terms.</p></section>
    </LegalPage>
  );
}
