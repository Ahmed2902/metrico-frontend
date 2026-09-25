import { BehaviorScreen } from "@/modules/pixel/components/BehaviorScreen";
import { StorefrontSourcePreview } from "@/modules/pixel/components/StorefrontSourcePreview";

export default function StorefrontBehaviorPage() {
  return (
    <>
      <BehaviorScreen />
      <div className="feature-page storefront-source-preview-shell">
        <StorefrontSourcePreview />
      </div>
    </>
  );
}
