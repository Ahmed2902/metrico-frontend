import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Data Processing Terms",
  description: "Metrico data-processing commitments for merchant personal data handled while providing the service.",
  path: "/data-processing",
});

export default function DataProcessingPage() {
  return (
    <LegalPage
      eyebrow="Data processing"
      title="Data processing terms built around merchant control."
      intro="These public data-processing terms describe Metrico's baseline commitments when it processes personal data on behalf of a merchant through the service. Contract-specific terms or an executed order form can supplement them."
    >
      <section><h2>Roles</h2><p>For merchant data submitted or synchronized to provide Metrico features, the merchant determines why that data is used and Metrico processes it to provide the service. For Metrico&apos;s own account administration, security, fraud prevention, and service operations, applicable privacy law may assign different roles.</p></section>
      <section><h2>Documented instructions</h2><p>Metrico processes merchant data to deliver the features the merchant enables, including synchronization, analytics, reporting, product-to-ad analysis, first-party behavior analysis when enabled, and support. Connecting or disconnecting a supported provider is part of those instructions.</p></section>
      <section><h2>Confidentiality and access</h2><p>Access to production systems and merchant data should be limited to people and systems that need it to operate, secure, support, or improve the service. People with access are expected to be bound by appropriate confidentiality obligations.</p></section>
      <section><h2>Security</h2><p>Metrico uses technical and organizational measures intended to protect merchant data, including authenticated access, provider authorization boundaries, protected credentials, tenant-aware application controls, operational logging, and data-quality safeguards. See the <a href="/security">security page</a> for the product-level security model.</p></section>
      <section><h2>Subprocessors</h2><p>Metrico may use infrastructure and service providers to host, secure, monitor, communicate, and operate the service. Those providers are expected to process data only for the contracted service purpose. See the <a href="/subprocessors">subprocessor page</a> for the current public disclosure model.</p></section>
      <section><h2>Data-subject requests</h2><p>Where Metrico processes personal data for a merchant, the merchant remains the primary point of contact for its customers. Metrico will provide reasonable assistance available through the service and support channels so the merchant can respond to valid access, correction, deletion, restriction, or portability requests that apply to its data.</p></section>
      <section><h2>Deletion and return</h2><p>On verified account deletion, applicable merchant data is scheduled for deletion subject to security, backup, fraud-prevention, dispute, and legal-retention requirements. Disconnecting a provider stops future synchronization but does not by itself guarantee immediate deletion of previously synchronized data. See <a href="/data-deletion">data deletion</a>.</p></section>
      <section><h2>International processing</h2><p>Infrastructure providers can process data in more than one country. Where applicable law requires a transfer mechanism, Metrico and its providers should rely on an appropriate contractual or legal transfer mechanism for the relevant processing.</p></section>
      <section><h2>Incident cooperation</h2><p>If Metrico confirms a security incident affecting merchant personal data, it will use the available merchant contact channels to provide information reasonably necessary for the merchant to meet its own obligations, consistent with investigation and security needs.</p></section>
      <section><h2>Contact</h2><p>Questions about data-processing terms or a contract-specific DPA can be submitted through the <a href="/contact">contact page</a>.</p></section>
    </LegalPage>
  );
}
