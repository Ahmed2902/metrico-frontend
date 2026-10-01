import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Privacy Policy",
  description: "How Stride collects, uses, shares, protects, retains, and deletes account, Shopify, advertising, and first-party analytics data.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy policy"
      title="Your commerce data stays your commerce data."
      intro="This policy explains how Stride handles information when merchants use the website, create an account, connect commerce or advertising platforms, enable first-party behavior measurement, or contact support."
    >
      <section><h2>Information we receive</h2><p>Account information can include your name, email address, authentication and session information, workspace membership, and support communications. When a merchant authorizes an integration, Stride can receive the data required by the enabled feature, including products, variants, inventory, locations, orders, refunds, advertising accounts, campaigns, groups, ads, creatives, attributed performance metrics, and synchronization status.</p></section>
      <section><h2>First-party behavior data</h2><p>When Stride Pixel is intentionally enabled for a store, Stride can receive first-party storefront events needed to provide session, funnel, and journey analysis. Those observations remain distinguishable from provider-attributed advertising results and are not presented as causal proof.</p></section>
      <section><h2>How we use information</h2><ul><li>Authenticate merchants and provide account and workspace features.</li><li>Synchronize and reconcile authorized commerce and advertising data.</li><li>Generate analytics, mappings, historical findings, and recommendation support.</li><li>Operate first-party behavior and attribution features when a merchant enables them.</li><li>Secure sessions, prevent abuse, diagnose failures, and maintain reliability.</li><li>Provide support, account notices, verification, and password-recovery communications.</li><li>Measure public-site conversion events when measurement is intentionally configured.</li><li>Improve product quality without silently changing merchant budgets or provider settings.</li></ul></section>
      <section><h2>Why processing occurs</h2><p>Depending on the relationship and applicable law, processing can be necessary to provide the service requested by a merchant, protect the service and users, comply with legal obligations, or pursue legitimate operational interests such as security and product reliability. Where consent is the required basis for an optional activity, that activity should not begin before the required consent is obtained.</p></section>
      <section><h2>Cookies and browser storage</h2><p>Stride uses session technology necessary to keep merchants signed in securely. Optional measurement technology is treated separately from essential authentication. See the <a href="/cookies">Cookie Policy</a> for details.</p></section>
      <section><h2>Sharing and subprocessors</h2><p>Stride does not sell merchant commerce data. Information can be processed by infrastructure and service providers needed to host, secure, monitor, communicate, or operate the service, and by a connected platform when the merchant instructs Stride to exchange data with that platform. See <a href="/subprocessors">Subprocessors</a> and <a href="/data-processing">Data Processing Terms</a>.</p></section>
      <section><h2>Retention</h2><p>Stride retains information for as long as reasonably needed to provide the service, secure accounts, resolve disputes, meet contractual or legal obligations, and maintain appropriate backups. Retention differs by data category and enabled feature. Raw first-party event retention can be separately bounded by the service configuration.</p></section>
      <section><h2>Deletion and disconnection</h2><p>Merchants can disconnect supported integrations and can request verified account deletion. Disconnecting stops future synchronization but does not necessarily erase records already stored by Stride or independently held by the provider. See <a href="/data-deletion">Data Deletion</a> for the request process.</p></section>
      <section><h2>Your privacy choices and rights</h2><p>Depending on where you live, privacy law may provide rights to access, correct, delete, restrict, object to, or obtain a portable copy of certain personal information. Merchants can submit account-related requests through Stride support. Shoppers whose information is controlled by a merchant should generally contact that merchant first so Stride can assist the merchant where applicable.</p></section>
      <section><h2>Security</h2><p>Stride uses access controls, provider authorization boundaries, protected credentials, tenant-aware application logic, and operational safeguards intended to protect data. No internet service can guarantee absolute security. Product-level controls and reporting guidance are described on the <a href="/security">Security</a> and <a href="/responsible-disclosure">Responsible Disclosure</a> pages.</p></section>
      <section><h2>International processing</h2><p>Stride and its service providers can process data from more than one country. Where an applicable privacy law requires a transfer mechanism, the relevant processing should rely on an appropriate contractual or legal mechanism.</p></section>
      <section><h2>Children</h2><p>Stride is a business service for merchants and is not directed to children. Merchants are responsible for operating their storefronts and connected customer-data practices in accordance with laws that apply to them.</p></section>
      <section><h2>Changes and contact</h2><p>We update this policy when our data practices materially change. The date above identifies the current version. Privacy questions or verified requests can be submitted through the <a href="/contact">contact page</a>.</p></section>
    </LegalPage>
  );
}
