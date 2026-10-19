import Link from "next/link";
import { MetaMappingAdReviewBoundary } from "@/modules/ads/components/MetaMappingAdReviewBoundary";
import { MetaMappingQueueBoundary } from "@/modules/ads/components/MetaMappingQueueBoundary";
import { PageHeader } from "@/shared/components/ui/PageHeader";

export default async function MappingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const rawAdId = query.ad;
  const adId = Array.isArray(rawAdId) ? rawAdId[0] : rawAdId;

  if (adId?.trim()) return <MetaMappingAdReviewBoundary adId={adId.trim()} />;

  return (
    <div className="feature-page mappings-page">
      <PageHeader
        eyebrow="Commerce × paid media"
        title="Mappings"
        description="Review the Shopify targets attached to Meta ads. Confirm or correct automatic matches; shared and ambiguous exposure stays separate instead of being guessed onto products."
        actions={
          <>
            <Link className="secondary-button" href="/app/ads">
              Marketing overview
            </Link>
            <Link
              className="secondary-button"
              href="/app/intelligence/product-ads"
            >
              Product × Ads
            </Link>
          </>
        }
      />
      <MetaMappingQueueBoundary />
    </div>
  );
}
