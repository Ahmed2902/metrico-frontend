import { V1ContractState } from "@/shared/components/v1/V1ContractState";

export default function ReportsPage() {
  return (
    <V1ContractState
      eyebrow="Reports · historical brief"
      title="Reports"
      description="V1 reports summarize what changed across Shopify and Meta, what deserves investigation, and which data-quality caveats limit the conclusion. Forecast reports are not part of launch."
      endpoint="V1 report contract · backend #41 phase V1-8"
      source="Stride"
      nextHref="/app/overview"
      nextLabel="Back to overview"
    />
  );
}
