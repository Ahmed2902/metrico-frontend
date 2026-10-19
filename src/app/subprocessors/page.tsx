import type { Metadata } from "next";
import { LegalPage } from "@/modules/landing/components/LegalPage";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Subprocessors",
  description:
    "How Metrico discloses service providers that may process merchant data while operating the service.",
  path: "/subprocessors",
});

export default function SubprocessorsPage() {
  return (
    <LegalPage
      eyebrow="Subprocessors"
      title="Infrastructure should be visible, not implied."
      intro="Metrico uses service providers to operate parts of the application. This page explains the categories we disclose and separates Metrico subprocessors from Shopify, which a merchant independently authorizes."
    >
      <section>
        <h2>Service-provider categories</h2>
        <p>
          A production Metrico deployment can use providers for application
          hosting and content delivery, managed database infrastructure, cache
          or queue infrastructure, transactional email, observability, and
          incident response. Only providers actually enabled for the production
          service should be represented as active subprocessors.
        </p>
      </section>
      <section>
        <h2>Application hosting</h2>
        <p>
          The prepared production deployment uses Amazon Web Services (AWS) for
          application hosting and Supabase for managed PostgreSQL. These
          providers process data needed to deliver the service when that
          deployment is active.
        </p>
      </section>
      <section>
        <h2>Transactional email</h2>
        <p>
          The backend supports Resend for account-verification and
          password-recovery email. Resend is a subprocessor only for deployments
          where that integration is configured and used.
        </p>
      </section>
      <section>
        <h2>Error monitoring</h2>
        <p>
          When enabled, Sentry receives application error types and stack
          locations to help us diagnose failures. Metrico removes raw exception
          messages, request details, customer identifiers, and provider payloads
          from these reports. Session recording, performance tracing, and log
          forwarding are disabled.
        </p>
      </section>
      <section>
        <h2>Deployment-dependent infrastructure</h2>
        <p>
          Database, cache, backend-hosting, and observability providers can
          differ by environment. Metrico does not publish a provider as an
          active subprocessor solely because the codebase supports it. Merchants
          that need the exact production list for contracting or compliance can
          request it through the contact channel.
        </p>
      </section>
      <section>
        <h2>Connected commerce and ad platforms</h2>
        <p>
          Shopify is the commerce platform a merchant authorizes Metrico to
          connect to. Merchants can authorize native Meta and TikTok
          connections, and can optionally use Meta through their own Make
          workspace. Make processes the selected advertising reports and, when
          enabled, permitted conversion events before forwarding them to Meta.
          The merchant chooses the Make region and controls its Meta
          connections. Each platform&apos;s own terms and privacy roles continue
          to apply.
        </p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>
          Material changes to the production subprocessor set should be
          reflected on this page before or when the new provider begins
          processing merchant data, subject to any contract-specific notice
          commitments.
        </p>
      </section>
      <section>
        <h2>Need the exact production list?</h2>
        <p>
          Use the <a href="/contact">contact page</a> and identify the store or
          account involved. Do not send API keys, provider tokens, passwords, or
          other secrets.
        </p>
      </section>
    </LegalPage>
  );
}
