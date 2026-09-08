import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";

export const metadata: Metadata = { title: "Contact", description: "Contact the Stride team." };

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || null;

export default function ContactPage() {
  return (
    <LegalPage
      eyebrow="Contact"
      title="Talk to the Stride team."
      intro={supportEmail
        ? "Questions about Shopify setup, security, product access, or advertising intelligence can be routed through the support address below."
        : "This deployment does not have a public support mailbox configured yet. Configure the support contact before sending merchants here."
      }
    >
      <section>
        <h2>Email</h2>
        <p>{supportEmail ? <a href={`mailto:${supportEmail}`}>{supportEmail}</a> : "Support email is not configured for this deployment."}</p>
      </section>
      <section><h2>Merchant support</h2><p>When contacting support about a connected store, include the store domain and a short description of the issue. Do not send provider access tokens, passwords, or other secrets by email.</p></section>
      <section><h2>Security reports</h2><p>{supportEmail ? "Use the same support address with “Security” in the subject line for suspected security issues. A dedicated disclosure channel can replace this route when the security program expands." : "A public security-reporting address must be configured before launch. Do not publish a guessed or unowned mailbox as the disclosure contact."}</p></section>
    </LegalPage>
  );
}
