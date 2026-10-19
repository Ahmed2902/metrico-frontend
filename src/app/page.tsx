import { CommerceMarketing } from "@/modules/commerce/CommerceMarketing";
import {
  buildPublicMetadata,
  DEFAULT_DESCRIPTION,
} from "@/modules/marketing-site/seo";
export const metadata = buildPublicMetadata({
  title: "Metrico — Automatic Shopify intelligence",
  description: DEFAULT_DESCRIPTION,
  path: "/",
});
export default function Page() {
  return <CommerceMarketing />;
}
