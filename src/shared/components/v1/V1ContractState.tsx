import Link from "next/link";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceLegend } from "@/shared/components/ui/SourceBadge";

type ContractSource =
  | "Shopify"
  | "Meta"
  | "TikTok"
  | "Google"
  | "Provider"
  | "Shopify + Meta"
  | "Shopify + provider"
  | "Metrico";

export function V1ContractState({
  eyebrow,
  title,
  description,
  endpoint,
  source,
  nextHref,
  nextLabel,
}: {
  eyebrow: string;
  title: string;
  description: string;
  endpoint: string;
  source: ContractSource;
  nextHref?: string;
  nextLabel?: string;
}) {
  return (
    <div className="feature-page v1-contract-page">
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        actions={nextHref ? <Link className="secondary-button" href={nextHref}>{nextLabel ?? "Open available data"}</Link> : undefined}
      />

      <section className="v1-contract-state">
        <div className="v1-contract-state-copy">
          <span>DATA CONTRACT</span>
          <h2>This surface is waiting for its production read model.</h2>
          <p>
            Metrico does not fill unavailable product surfaces with mocked merchant metrics. The route and interaction model stay explicit until the real response is available.
          </p>
        </div>
        <dl>
          <div><dt>Backend source</dt><dd>{source}</dd></div>
          <div><dt>Expected contract</dt><dd><code>{endpoint}</code></dd></div>
          <div><dt>Current state</dt><dd>Unavailable — production read model not connected</dd></div>
          <div><dt>Precision rule</dt><dd>No invented values or predictive language</dd></div>
        </dl>
      </section>

      <section className="v1-source-explainer">
        <div>
          <span>Every number keeps its identity</span>
          <h2>Shopify truth and provider attribution are never silently blended.</h2>
        </div>
        <SourceLegend />
      </section>
    </div>
  );
}
