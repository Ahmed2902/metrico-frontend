import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Data Deletion",
  description: "How Stride merchants can disconnect providers and request verified deletion of account and synchronized merchant data.",
  path: "/data-deletion",
});

export default function DataDeletionPage() {
  return (
    <LegalPage
      eyebrow="Data deletion"
      title="A clear route to disconnect and delete."
      lastUpdated="October 2, 2026"
      intro="Merchants can stop future provider synchronization by disconnecting supported integrations and can request verified deletion of their Stride account and retained merchant data through support."
    >
      <section><h2>Remove the Shopify app</h2><p>Uninstall Stride from Shopify Admin → Settings → Apps and sales channels. This stops app access and cancels the Shopify app subscription. Shopify normally sends a shop-redaction notification 48 hours after uninstall if the app has not been reinstalled. Stride processes that notification to erase its store data. Customer data requests and redactions are also handled through Shopify privacy notifications.</p></section>
      <section><h2>Disconnect a provider</h2><p>Use Stride&apos;s integration settings to disconnect supported commerce or advertising providers where that control is available. Disconnecting revokes or removes the Stride-side connection used for future synchronization. You may also need to revoke Stride from the provider&apos;s own account settings.</p></section>
      <section><h2>Request account deletion</h2><p>Submit a deletion request through the <a href="/contact">contact page</a> from an authorized Shopify store owner. Include the store domain or workspace identifier so the request can be located. Never send passwords, API keys, OAuth tokens, or other secrets.</p></section>
      <section><h2>Verification</h2><p>Stride may verify account ownership before deleting data so one person cannot erase another merchant&apos;s workspace. Additional verification can be required when a request is sent from an email address that does not match the account.</p></section>
      <section><h2>What deletion covers</h2><p>A verified deletion request is intended to remove account-linked merchant data that Stride controls, including synchronized commerce and advertising records and Stride-derived records associated with that workspace, subject to the exceptions below.</p></section>
      <section><h2>What can remain temporarily</h2><p>Security logs, fraud-prevention records, billing or dispute records, and encrypted backups can remain for the period reasonably required by their purpose or applicable legal obligations. Backup copies age out through the relevant backup-retention process rather than being used as active product data.</p></section>
      <section><h2>Provider copies</h2><p>Deleting data from Stride does not delete information independently held by Shopify, Meta, TikTok, Google, or another connected provider. Requests concerning provider-controlled copies must be made through that provider&apos;s own privacy process.</p></section>
      <section><h2>Customer privacy requests</h2><p>If you are a shopper or customer of a merchant that uses Stride, contact that merchant first. The merchant controls its customer relationship and can ask Stride for assistance with a valid request involving data Stride processes on the merchant&apos;s behalf.</p></section>
    </LegalPage>
  );
}
