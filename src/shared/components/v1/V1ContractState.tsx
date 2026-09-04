import Link from "next/link";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceLegend } from "@/shared/components/ui/SourceBadge";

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
  source: "Shopify" | "Meta" | "Shopify + Meta" | "Stride";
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
          <span>V1 DATA CONTRACT</span>
          <h2>This surface is intentionally waiting for its real backend read model.</h2>
          <p>
            Stride will not fill this page with mocked production metrics. The route and interaction model are ready so the real V1 response can be wired without redesigning the workspace.
          </p>
        </div>
        <dl>
          <div><dt>Backend source</dt><dd>{source}</dd></div>
          <div><dt>Planned contract</dt><dd><code>{endpoint}</code></dd></div>
          <div><dt>Current state</dt><dd>Unavailable — backend #41 not on main yet</dd></div>
          <div><dt>Precision rule</dt><dd>No invented values or predictive language</dd></div>
        </dl>
      </section>

      <section className="v1-source-explainer">
        <div>
          <span>Every number keeps its identity</span>
          <h2>Shopify truth and Meta attribution are never silently blended.</h2>
        </div>
        <SourceLegend />
      </section>
    </div>
  );
}
