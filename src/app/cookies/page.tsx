import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Cookie Policy",
  description: "How Metrico uses essential session technology and any optional analytics cookies on its website and application.",
  path: "/cookies",
});

export default function CookiesPage() {
  return (
    <LegalPage
      eyebrow="Cookie policy"
      title="Cookies should have a clear job."
      lastUpdated="October 2, 2026"
      intro="This policy explains the browser storage and cookie-like technologies Metrico uses for authentication, security, preferences, and—only when intentionally enabled—measurement."
    >
      <section><h2>Essential cookies</h2><p>Metrico uses session mechanisms that are necessary to authenticate merchants, restore signed-in sessions, protect account access, and keep the application functioning. These technologies are not used to build advertising profiles.</p></section>
      <section><h2>Analytics and measurement</h2><p>The public site can be configured with a first-party analytics endpoint to understand events such as sign-up intent and navigation. Metrico does not treat an analytics provider as enabled merely because the code supports one. If a deployment introduces non-essential cookies or similar identifiers, they should be activated only in accordance with the consent requirements that apply to that visitor.</p></section>
      <section><h2>Connected platforms</h2><p>When you choose to connect Shopify, Meta, TikTok, Google, or another supported provider, that provider may use its own cookies or browser storage on pages it operates, including OAuth authorization pages. Those technologies are governed by the provider&apos;s own policies.</p></section>
      <section><h2>Your controls</h2><p>You can use browser controls to inspect, block, or delete cookies. The embedded Shopify app authenticates with short-lived Shopify session tokens and works when third-party cookies or local storage are unavailable. Theme preferences use browser storage when available and fall back to the default theme. Where Metrico deploys optional cookie-based measurement, the site should expose the applicable consent controls before those optional technologies are used.</p></section>
      <section><h2>Retention</h2><p>Session and preference lifetimes differ by purpose. Authentication sessions are limited by the session configuration of the service, while browser-cleared storage is removed when you delete it or when its configured lifetime expires.</p></section>
      <section><h2>Changes</h2><p>We update this page when the categories or purposes of browser storage materially change. The date at the top of this page identifies the current version.</p></section>
      <section><h2>Questions</h2><p>Questions about cookies, browser storage, or website measurement can be sent through the <a href="/contact">contact page</a>.</p></section>
    </LegalPage>
  );
}
