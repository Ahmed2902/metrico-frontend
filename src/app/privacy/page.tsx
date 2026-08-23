import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";

export const metadata: Metadata = { title: "Privacy", description: "How Northstar handles account, Shopify, analytics, and integration data." };

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy"
      title="Your commerce data stays your commerce data."
      intro="Northstar uses merchant data to provide the product, maintain the account, secure the service, and improve reliability. We do not present preview integrations as connected data sources."
    >
      <section><h2>Data we receive</h2><p>Account information can include your name, email address, authentication/session information, and store membership. After Shopify authorization, Northstar can receive the commerce data required by enabled features, such as products, variants, inventory, locations, orders, refunds, and synchronization status.</p></section>
      <section><h2>Connected platforms</h2><p>Shopify is the live commerce source in the current product. Meta paid-demand and recommendation surfaces remain gated until their provider sync and mapping pipeline is enabled. Northstar does not treat preview values on the marketing site as merchant data.</p></section>
      <section><h2>How data is used</h2><ul><li>Provide authenticated merchant workspaces and Shopify-connected features.</li><li>Synchronize and reconcile commerce data requested by the merchant.</li><li>Detect errors, protect sessions, and maintain service reliability.</li><li>Measure landing-page conversion events when analytics is configured.</li><li>Develop future forecasting and recommendation features without silently changing merchant budgets.</li></ul></section>
      <section><h2>Cookies and sessions</h2><p>Northstar uses authentication session mechanisms required to keep merchants signed in securely. The application architecture keeps short-lived access tokens in memory and relies on a refresh-session cookie for session restoration. Additional analytics cookies are only introduced when an analytics provider is intentionally configured.</p></section>
      <section><h2>Data sharing</h2><p>Northstar does not sell merchant commerce data. Data can be processed by infrastructure and service providers necessary to host, secure, monitor, communicate, or operate the service. Subprocessor information can be provided as part of the production service documentation.</p></section>
      <section><h2>Deletion and disconnection</h2><p>Merchants can disconnect supported integrations and request account deletion. Provider tokens are removed or revoked as part of the disconnection/deletion flow, subject to backup, security, and legal-retention obligations that apply to the service.</p></section>
      <section><h2>Your choices</h2><p>You can choose whether to connect a supported provider, whether to follow a recommendation, and whether to continue using the service. Recommendations are designed to be read-only by default unless a future product explicitly asks for permission to perform an action.</p></section>
    </LegalPage>
  );
}
