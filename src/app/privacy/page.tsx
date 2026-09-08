import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";

export const metadata: Metadata = { title: "Privacy", description: "How Stride handles account, Shopify, analytics, and integration data." };

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy"
      title="Your commerce data stays your commerce data."
      intro="Stride uses merchant data to provide the product, maintain the account, secure the service, and improve reliability. We do not present illustrative values or unavailable integrations as merchant evidence."
    >
      <section><h2>Data we receive</h2><p>Account information can include your name, email address, authentication/session information, and store membership. After Shopify authorization, Stride can receive the commerce data required by enabled features, such as products, variants, inventory, locations, orders, refunds, and synchronization status.</p></section>
      <section><h2>Connected platforms</h2><p>Connected commerce and advertising data is used only to power the features the merchant authorizes. Stride keeps Shopify commerce truth, provider-attributed advertising evidence, Stride-derived mappings, and first-party Pixel observations distinguishable rather than treating them as one source.</p></section>
      <section><h2>How data is used</h2><ul><li>Provide authenticated merchant workspaces and connected-provider features.</li><li>Synchronize, reconcile, and analyze commerce and advertising evidence requested by the merchant.</li><li>Materialize privacy-bounded first-party behavior and journey evidence when Stride Pixel is enabled.</li><li>Detect errors, protect sessions, and maintain service reliability.</li><li>Measure landing-page conversion events when analytics is configured.</li><li>Develop and improve decision-support and recommendation features without silently changing merchant budgets.</li></ul></section>
      <section><h2>Cookies and sessions</h2><p>Stride uses authentication session mechanisms required to keep merchants signed in securely. The application architecture keeps short-lived access tokens in memory and relies on a refresh-session cookie for session restoration. Additional analytics cookies are only introduced when an analytics provider is intentionally configured.</p></section>
      <section><h2>Data sharing</h2><p>Stride does not sell merchant commerce data. Data can be processed by infrastructure and service providers necessary to host, secure, monitor, communicate, or operate the service. Subprocessor information can be provided as part of the production service documentation.</p></section>
      <section><h2>Deletion and disconnection</h2><p>Merchants can disconnect supported integrations and can contact Stride about account deletion. Provider tokens and retained data are handled according to the applicable disconnect, privacy, retention, and deletion workflows, subject to backup, security, and legal obligations that apply to the service.</p></section>
      <section><h2>Your choices</h2><p>You can choose whether to connect a supported provider, whether to follow a recommendation, and whether to continue using the service. V1 recommendations are read-only; any future provider write capability requires a separate, explicit merchant authorization boundary.</p></section>
    </LegalPage>
  );
}
