import { ProviderNeutralHierarchyScreen } from "@/modules/ads/components/ProviderNeutralHierarchyScreen";
import { MakeReportsPanel } from "@/modules/ads/components/MakeReportsPanel";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ source?: string }>;
}) {
  const query = await searchParams;
  return query.source === "make" || query.source === "windsor" ? (
    <MakeReportsPanel level="campaign" />
  ) : (
    <ProviderNeutralHierarchyScreen level="campaigns" />
  );
}
