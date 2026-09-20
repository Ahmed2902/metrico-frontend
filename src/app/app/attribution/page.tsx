import Link from "next/link";
import { AttributionScreen } from "@/modules/pixel/components/AttributionScreen";

export default function JourneyAttributionPage() {
  return (
    <div className="grid gap-5">
      <nav className="analytics-subnav" aria-label="Storefront views">
        <Link href="/app/behavior">Overview</Link>
        <Link href="/app/behavior/sessions">Sessions</Link>
        <Link className="active" href="/app/attribution">Attribution</Link>
      </nav>
      <AttributionScreen />
    </div>
  );
}
