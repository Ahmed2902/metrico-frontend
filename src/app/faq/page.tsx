import { CommerceMarketing } from "@/modules/commerce/CommerceMarketing";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";
export const metadata = buildPublicMetadata({
  title: "Metrico — Faq",
  description:
    "Metrico reads Shopify commerce records automatically and shows what the available evidence supports.",
  path: "/faq",
});
export default function Page() {
  return (
    <CommerceMarketing
      heading={"Practical answers.\nClear expectations."}
      intro={
        "Metrico reads Shopify commerce records automatically and shows what the available evidence supports."
      }
    />
  );
}
