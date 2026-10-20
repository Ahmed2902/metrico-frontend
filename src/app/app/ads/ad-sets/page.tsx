import { ProviderNeutralHierarchyScreen } from "@/modules/ads/components/ProviderNeutralHierarchyScreen";
import { WindsorReportsPanel } from "@/modules/ads/components/WindsorReportsPanel";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ source?: string }>;
}) {
  const query = await searchParams;
  return query.source === "windsor" ? (
    <WindsorReportsPanel level="adset" />
  ) : (
    <ProviderNeutralHierarchyScreen level="groups" />
  );
}
