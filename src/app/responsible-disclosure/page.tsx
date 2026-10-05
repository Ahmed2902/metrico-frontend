import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Responsible Disclosure",
  description: "How to responsibly report a suspected security vulnerability affecting Metrico.",
  path: "/responsible-disclosure",
});

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || null;

export default function ResponsibleDisclosurePage() {
  return (
    <LegalPage
      eyebrow="Responsible disclosure"
      title="Report security issues without putting merchants at risk."
      intro="If you believe you found a vulnerability in Metrico, report it privately with enough detail for us to reproduce and investigate it."
    >
      <section><h2>How to report</h2><p>{supportEmail ? <>Email <a href={`mailto:${supportEmail}?subject=Security%20report`}>{supportEmail}</a> with “Security report” in the subject.</> : <>Use the <a href="/contact">contact page</a>. The production deployment should configure a monitored support mailbox before launch.</>}</p></section>
      <section><h2>Include</h2><ul><li>The affected URL, route, feature, or provider integration.</li><li>Clear reproduction steps and the security impact you observed.</li><li>Any request or response details with secrets and personal data redacted.</li><li>A safe way to contact you for clarification.</li></ul></section>
      <section><h2>Please avoid</h2><ul><li>Accessing, altering, or deleting data that does not belong to you.</li><li>Disrupting production service, rate limits, or connected provider APIs.</li><li>Social engineering, credential theft, spam, denial of service, or physical attacks.</li><li>Publishing an unpatched issue before there has been a reasonable opportunity to investigate and remediate it.</li></ul></section>
      <section><h2>Good-faith research</h2><p>Reports made in good faith should minimize access to real merchant data and stop once the security impact is demonstrated. This page is not permission to test third-party systems such as Shopify, Meta, TikTok, Google, Vercel, or other providers outside the scope of Metrico&apos;s own service.</p></section>
      <section><h2>Response expectations</h2><p>Metrico will prioritize reports according to demonstrated impact and exploitability. Acknowledgement and remediation timing can vary with severity, reproducibility, dependencies, and provider involvement, so this page does not promise a fixed resolution window.</p></section>
    </LegalPage>
  );
}
