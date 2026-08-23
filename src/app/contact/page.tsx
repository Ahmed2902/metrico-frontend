import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";

export const metadata: Metadata = { title: "Contact", description: "Contact the Northstar team." };

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@northstar.app";

export default function ContactPage() {
  return (
    <LegalPage
      eyebrow="Contact"
      title="Talk to the Northstar team."
      intro="Questions about Shopify setup, security, product access, or future Meta intelligence can be routed through the support address below."
    >
      <section><h2>Email</h2><p><a href={`mailto:${supportEmail}`}>{supportEmail}</a></p></section>
      <section><h2>Merchant support</h2><p>When contacting support about a connected store, include the store domain and a short description of the issue. Do not send provider access tokens, passwords, or other secrets by email.</p></section>
      <section><h2>Security reports</h2><p>Use the same support address with “Security” in the subject line for suspected security issues. A dedicated disclosure channel can replace this route when the security program expands.</p></section>
    </LegalPage>
  );
}
