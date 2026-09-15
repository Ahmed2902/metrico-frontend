import Link from "next/link";
import { MetaMappingReviewScreen } from "@/modules/ads/components/MetaMappingReviewScreen";
import { PageHeader } from "@/shared/components/ui/PageHeader";

export default function MappingsPage() {
  return (
    <div className="stride-v2-mappings-entry">
      <PageHeader
        eyebrow="Commerce × paid media"
        title="Mappings"
        description="Tell Stride what each Meta ad actually promotes. Confirm strong automatic matches or override them with the Shopify products and collections you know are correct."
        actions={<>
          <Link className="secondary-button" href="/app/ads">Advertising</Link>
          <Link className="secondary-button" href="/app/intelligence/product-ads">Product × Ads</Link>
        </>}
      />
      <MetaMappingReviewScreen />
    </div>
  );
}
