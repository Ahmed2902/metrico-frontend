import { CommerceMarketing } from "@/modules/commerce/CommerceMarketing";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";
export const metadata = buildPublicMetadata({
  title: "Metrico — Features",
  description:
    "Sales changes, variant availability, refund pressure, discounts, product pairs and stock movement. All grounded in synchronized Shopify records.",
  path: "/features",
});
export default function Page() {
  return (
    <CommerceMarketing
      heading={"Understand the details.\nAct with the evidence."}
      intro={
        "Sales changes, variant availability, refund pressure, discounts, product pairs and stock movement. All grounded in synchronized Shopify records."
      }
    />
  );
}
