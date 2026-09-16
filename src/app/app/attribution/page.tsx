import Link from "next/link";
import { AttributionScreen } from "@/modules/pixel/components/AttributionScreen";
import { PageHeader } from "@/shared/components/ui/PageHeader";

export default function JourneyAttributionPage() {
  return (
    <div className="grid gap-5 [&>.feature-page>.page-header]:hidden">
      <PageHeader
        eyebrow="Storefront · first-party evidence"
        title="Attribution"
        description="Understand observed first-touch, last-touch, assist and path evidence before exact Shopify-linked purchases. This is descriptive journey evidence, not causal lift."
        actions={<Link className="secondary-button" href="/app/mappings">Review mappings</Link>}
      />
      <nav className="analytics-subnav" aria-label="Storefront views">
        <Link href="/app/behavior">Overview</Link>
        <Link href="/app/behavior/sessions">Sessions</Link>
        <Link className="active" href="/app/attribution">Attribution</Link>
      </nav>
      <AttributionScreen />
    </div>
  );
}
