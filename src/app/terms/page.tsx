import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Terms of Service",
  description:
    "Terms governing Metrico accounts, connected providers, subscriptions, recommendations, acceptable use, and merchant responsibilities.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Terms of service"
      title="Clear product boundaries, clear merchant control."
      lastUpdated="October 2, 2026"
      intro="These terms describe the baseline conditions for using Metrico. Plan-specific checkout terms, an order form, or another signed agreement can supplement or replace parts of these public terms for that customer."
    >
      <section>
        <h2>Eligibility and authority</h2>
        <p>
          You may use Metrico only if you can enter into the agreement that
          applies to the account and only for stores, advertising accounts,
          data, and provider connections you are authorized to manage. You are
          responsible for accurate registration information and for protecting
          credentials used to access the service.
        </p>
      </section>
      <section>
        <h2>Connected providers</h2>
        <p>
          Metrico depends on third-party platforms such as Shopify. Their
          availability, APIs, scopes, rate limits, attribution methods, and
          policies can change independently of Metrico. You are responsible for
          complying with the terms of the providers you connect.
        </p>
      </section>
      <section>
        <h2>Merchant data</h2>
        <p>
          You retain responsibility for merchant data you submit or authorize
          Metrico to access. You grant Metrico the rights necessary to host,
          process, transform, and display that data solely to operate, secure,
          support, and improve the service in accordance with the applicable
          privacy and data-processing terms.
        </p>
      </section>
      <section>
        <h2>Recommendations and analytics</h2>
        <p>
          Metrico surfaces historical findings, calculations, analytics, risks,
          opportunities, and recommendations from available commerce, inventory,
          and first-party evidence. Outputs are decision support rather than
          guarantees of future revenue, demand, inventory, profitability,
          attribution, or advertising performance. You remain responsible for
          reviewing the underlying business context and deciding whether to act.
        </p>
      </section>
      <section>
        <h2>Provider writes and merchant control</h2>
        <p>
          Commerce findings and MCP access are read-only. The public release uses TikTok; separately authorized
          advertising connections can read available reports and deliver
          permitted conversion events when the merchant enables sharing. A
          feature that can write to a provider must identify the action and
          operate inside the authorization boundary implemented for that
          feature. You remain responsible for the changes you approve.
        </p>
      </section>
      <section>
        <h2>Subscriptions and billing</h2>
        <p>
          Metrico app subscriptions are approved and billed through Shopify App
          Pricing. Essentials is $49.99 USD per 30 days and Pro is $84.99 USD
          per 30 days, before applicable taxes. Eligible stores may receive a 14-day
          trial with the features of their selected Essentials or Pro plan. Shopify displays eligibility, the selected
          plan, trial deadline and charge before approval; reinstalling does not
          guarantee another trial. After the trial, the selected plan and its
          limits apply.
        </p>
        <p>
          Manage upgrades and downgrades from Metrico → Settings &amp; billing →
          Manage plan in Shopify. Shopify determines the effective change date
          and any proration shown during approval. Uninstall Metrico in Shopify
          Admin to cancel its subscription. Reviewing or dismissing a finding
          does not cancel the app subscription. See the{" "}
          <a href="/refund-policy">Refund Policy</a> for charge disputes.
        </p>
      </section>
      <section>
        <h2>Preview and beta features</h2>
        <p>
          Features labeled Preview, Beta, experimental, or similar can change,
          be incomplete, or depend on provider access and synchronized evidence.
          They can be modified or withdrawn without the same availability
          expectations as generally available features.
        </p>
      </section>
      <section>
        <h2>Acceptable use</h2>
        <p>
          You may not access stores or accounts you do not control, bypass
          security or authorization controls, abuse provider APIs, probe other
          merchants&apos; data, upload malicious code, disrupt the service, use
          Metrico to violate law or provider policy, or attempt to obtain
          credentials or secrets belonging to another person.
        </p>
      </section>
      <section>
        <h2>Intellectual property</h2>
        <p>
          Metrico and its licensors retain rights in the service, software,
          design, documentation, and branding. These terms do not transfer
          ownership of Metrico technology or third-party platform intellectual
          property. Feedback may be used to improve the service without
          identifying confidential merchant information as public endorsement.
        </p>
      </section>
      <section>
        <h2>Service changes and availability</h2>
        <p>
          Metrico may add, modify, or remove features as the product evolves.
          Temporary interruptions can occur during maintenance, provider
          incidents, rate limiting, security events, or infrastructure failures.
          No service dependent on third-party APIs can guarantee uninterrupted
          availability.
        </p>
      </section>
      <section>
        <h2>Suspension and termination</h2>
        <p>
          You may stop using the service and disconnect integrations. Metrico
          may suspend or terminate access where reasonably necessary to protect
          the service, other users, connected providers, or address material
          violations of these terms. Data handling after termination follows the
          applicable privacy, deletion, retention, and contractual obligations.
        </p>
      </section>
      <section>
        <h2>Disclaimers and liability</h2>
        <p>
          To the extent permitted by applicable law, Metrico is provided without
          a guarantee that every dataset, attribution method, provider API,
          recommendation, or commercial outcome will be error-free or fit every
          merchant decision. Any contract-specific warranties, liability caps,
          indemnities, governing law, or dispute terms stated in an executed
          order form or signed agreement take precedence over inconsistent
          public terms.
        </p>
      </section>
      <section>
        <h2>Changes and contact</h2>
        <p>
          Material updates to these public terms are reflected by the updated
          date above. Questions about the terms applicable to a specific account
          can be submitted through the <a href="/contact">contact page</a>.
        </p>
      </section>
    </LegalPage>
  );
}
