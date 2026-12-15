import { redirect } from "next/navigation";
import { SHOPIFY_LISTING_URL } from "@/shared/config/shopify";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({ title: "Install Metrico on Shopify", description: "Find Metrico on the Shopify App Store.", path: "/install" });

/* Every install button already goes straight to the Shopify App Store listing; this keeps old /install links working by sending them there. */
export default function InstallPage() {
  redirect(SHOPIFY_LISTING_URL);
}
