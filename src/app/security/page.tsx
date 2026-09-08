import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";

export const metadata: Metadata = { title: "Security & data", description: "Stride security, access, provider, and recommendation-control principles." };

export default function SecurityPage() {
  return (
    <LegalPage
      eyebrow="Security & data"
      title="Commerce intelligence should earn access, not assume it."
      intro="Stride is designed around explicit provider authorization, short-lived application access, visible connection state, and read-only decision support by default."
    >
      <section><h2>Authentication</h2><p>The frontend uses short-lived access tokens in memory and a refresh-session cookie to restore authenticated sessions. Unauthenticated application routes redirect to the login flow rather than rendering a development bypass.</p></section>
      <section><h2>Shopify authorization</h2><p>Merchants initiate Shopify OAuth for a store they control. The callback is verified by the backend before provider tokens are accepted. The application exposes connection and synchronization health so merchants can see whether Shopify is active, requires reauthorization, or is unavailable.</p></section>
      <section><h2>Minimum necessary access</h2><p>Provider permissions should be requested only for features Stride actually operates. Exact Shopify scopes are shown during provider authorization and should be reviewed whenever the product adds a feature that requires broader access.</p></section>
      <section><h2>Read-only intelligence by default</h2><p>Historical findings and deterministic recommendations are intended to help merchants investigate and decide, not to silently act for them or predict guaranteed outcomes. Stride does not currently auto-change ad budgets. Any future provider write capability should require explicit authorization and a clear merchant action boundary.</p></section>
      <section><h2>Provider status</h2><p>Stride keeps provider-derived surfaces tied to real synchronized data and distinguishes synchronized merchant evidence from illustrative examples or unavailable states.</p></section>
      <section><h2>Data integrity</h2><p>The frontend is designed not to invent provider truth. Untracked inventory should not be silently interpreted as zero, provider attribution remains provider attribution, and first-party Pixel evidence remains descriptive observed behavior rather than causal proof.</p></section>
      <section><h2>Operational controls</h2><ul><li>Visible connection, synchronization, and Pixel operational health.</li><li>Explicit reauthorization when provider access expires.</li><li>Separate Shopify facts from attributed ad-platform outcomes and first-party behavior.</li><li>Loading, error, empty, and unavailable states rather than fabricated fallback values.</li><li>Merchant-controlled integration setup and provider permissions.</li></ul></section>
    </LegalPage>
  );
}
