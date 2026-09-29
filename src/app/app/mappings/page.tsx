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
        description="Tell Stride what each Meta ad actually promotes. Confirm strong automatic matches or replace them with the Shopify products and collections you know are correct."
        actions={<>
          <Link className="secondary-button" href="/app/ads">Advertising</Link>
          <Link className="secondary-button" href="/app/intelligence/product-ads">Product × Ads</Link>
        </>}
      />
      <MetaMappingQueueBoundary />
    </div>
  );
}
