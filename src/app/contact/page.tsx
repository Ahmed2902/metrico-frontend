import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Contact",
  description: "Contact Metrico about merchant support, privacy, data processing, billing, or security.",
  path: "/contact",
});

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || null;

export default function ContactPage() {
  return (
    <LegalPage
      eyebrow="Contact"
      title="Talk to the Metrico team."
      intro={supportEmail
        ? "Questions about Shopify setup, provider connections, privacy, billing, security, or advertising intelligence can be routed through the support address below."
        : "This deployment does not have a public support mailbox configured yet. Configure a real monitored address before production launch."
      }
    >
      <section>
        <h2>Email</h2>
        <p>{supportEmail ? <a href={`mailto:${supportEmail}`}>{supportEmail}</a> : "Support email is not configured for this deployment."}</p>
      </section>
      <section><h2>Merchant support</h2><p>When contacting support about a connected store, include the store domain and a short description of the issue. Do not send provider access tokens, passwords, API keys, or other secrets by email.</p></section>
      <section><h2>Privacy and deletion</h2><p>Identify the Shopify store and contact us as an authorized store owner or administrator. Data-deletion requests follow the verification process described on the <a href="/data-deletion">Data Deletion</a> page.</p></section>
      <section><h2>Security reports</h2><p>{supportEmail ? <>Use the same address with “Security report” in the subject and follow the <a href="/responsible-disclosure">Responsible Disclosure</a> guidance.</> : <>Follow the <a href="/responsible-disclosure">Responsible Disclosure</a> guidance. A monitored public mailbox must be configured before launch.</>}</p></section>
      <section><h2>Data-processing questions</h2><p>Contracting, privacy, and DPA questions can reference the public <a href="/data-processing">Data Processing Terms</a> and <a href="/subprocessors">Subprocessors</a> pages.</p></section>
    </LegalPage>
  );
}
