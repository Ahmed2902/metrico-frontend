import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Security & Data",
  description:
    "Metrico security principles for authentication, provider authorization, tenant isolation, data integrity, and responsible vulnerability reporting.",
  path: "/security",
});

export default function SecurityPage() {
  return (
    <LegalPage
      eyebrow="Security & data"
      title="Commerce intelligence should earn access, not assume it."
      intro="Metrico is designed around explicit provider authorization, protected application sessions, tenant-aware access, visible connection state, and merchant-controlled actions."
    >
      <section>
        <h2>Authentication</h2>
        <p>
          The frontend uses short-lived access tokens in memory and a
          refresh-session cookie to restore authenticated sessions.
          Unauthenticated application routes are gated rather than relying on a
          production development bypass.
        </p>
      </section>
      <section>
        <h2>Provider authorization</h2>
        <p>
          Merchants initiate OAuth or another supported authorization flow for
          accounts they control. Backend callbacks validate the authorization
          state before provider credentials are accepted. Connection and
          synchronization health is surfaced so a merchant can identify
          reauthorization or provider failures.
        </p>
      </section>
      <section>
        <h2>Minimum necessary access</h2>
        <p>
          Provider permissions should be requested only for features Metrico
          actually operates. Scope requirements are reviewed as integrations
          evolve, and provider write permissions are kept separate from
          read-only analysis wherever the provider model allows it.
        </p>
      </section>
      <section>
        <h2>Tenant and account boundaries</h2>
        <p>
          Authenticated workspace requests are expected to remain scoped to the
          selected merchant store and, where applicable, the selected
          advertising account. Provider identifiers supplied by a browser are
          not sufficient authority on their own; authorization checks must bind
          requested resources to the active merchant context.
        </p>
      </section>
      <section>
        <h2>Protected credentials</h2>
        <p>
          OAuth secrets, provider access tokens, signing secrets, encryption
          keys, and database credentials belong in protected server-side
          configuration. Public frontend configuration is reserved for values
          that are safe to expose to a browser.
        </p>
      </section>
      <section>
        <h2>Data integrity</h2>
        <p>
          Metrico is designed not to invent provider truth. Missing evidence
          should remain missing rather than being silently coerced into zero,
          source-specific attribution remains source-specific, and first-party
          behavior evidence remains descriptive observed behavior rather than
          causal proof.
        </p>
      </section>
      <section>
        <h2>Merchant-controlled actions</h2>
        <p>
          Commerce findings and MCP access are read-only. Separately authorized
          Meta and TikTok connections can read advertising reports and deliver
          permitted conversion events when the merchant enables sharing. When a
          feature can modify a provider, that capability must stay inside an
          explicit authorization and merchant-action boundary.
        </p>
      </section>
      <section>
        <h2>Operational safeguards</h2>
        <ul>
          <li>Visible provider connection and synchronization state.</li>
          <li>Explicit reauthorization when provider access expires.</li>
          <li>
            Separation of Shopify commerce facts, attributed ad-platform
            outcomes, and first-party behavior.
          </li>
          <li>
            Loading, error, empty, and unavailable states rather than fabricated
            fallback values.
          </li>
          <li>
            Logging and operational diagnostics designed to avoid exposing
            credentials.
          </li>
          <li>
            Environment-specific secrets kept out of browser-delivered source.
          </li>
        </ul>
      </section>
      <section>
        <h2>Reporting a vulnerability</h2>
        <p>
          If you believe you found a security issue, follow the{" "}
          <a href="/responsible-disclosure">Responsible Disclosure</a> process.
          A machine-readable security policy is also published at{" "}
          <a href="/.well-known/security.txt">/.well-known/security.txt</a>.
        </p>
      </section>
    </LegalPage>
  );
}
