import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";

export const metadata: Metadata = { title: "Terms", description: "Stride product terms and preview-feature boundaries." };

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Terms"
      title="Clear product boundaries, clear merchant control."
      intro="These terms describe the operating expectations for Stride accounts, connected commerce data, previews, recommendations, and merchant responsibility."
    >
      <section><h2>Using Stride</h2><p>You may use Stride only with accounts, stores, and provider connections you are authorized to manage. You are responsible for the accuracy of information you submit and for keeping account credentials secure.</p></section>
      <section><h2>Connected providers</h2><p>Stride depends on third-party platforms such as Shopify and, when enabled, Meta or TikTok. Provider availability, APIs, scopes, rate limits, and policies can change independently of Stride. You are responsible for complying with the terms of the providers you connect.</p></section>
      <section><h2>Preview and beta features</h2><p>Features labeled Preview, Beta, or similar are not represented as fully validated production capabilities. Their availability and reliability can depend on provider access, synchronized evidence, and the merchant&apos;s connected data.</p></section>
      <section><h2>Recommendations</h2><p>Stride V1 surfaces historical findings, risks, opportunities, and read-only recommendations from observed evidence and deterministic rules. These outputs do not predict future revenue, inventory availability, ad performance, or demand, and they are not guarantees of commercial outcomes. Merchants remain responsible for reviewing the supporting evidence and deciding whether to act or run a controlled test.</p></section>
      <section><h2>No silent budget changes</h2><p>The product is designed around read-only recommendations by default. Stride does not silently change advertising budgets or provider settings. Any future action-taking feature requires explicit merchant authorization and clearly identifies what it can change.</p></section>
      <section><h2>Service changes and availability</h2><p>Stride may improve, add, remove, or modify features as the product evolves. We aim to communicate material changes that affect connected data or merchant workflows. Temporary interruptions can occur during maintenance, provider incidents, or infrastructure failures.</p></section>
      <section><h2>Acceptable use</h2><p>You may not use Stride to access stores you do not control, interfere with the service, bypass security controls, abuse provider APIs, or use the product in violation of applicable law or provider policy.</p></section>
      <section><h2>Account termination</h2><p>You may stop using the service and disconnect integrations. Stride may suspend access when necessary to protect the service, other users, connected providers, or to address material violations of these terms.</p></section>
    </LegalPage>
  );
}
