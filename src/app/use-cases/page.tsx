import { CommerceMarketing } from "@/modules/commerce/CommerceMarketing";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";
export const metadata = buildPublicMetadata({
  title: "Metrico — Use-Cases",
  description:
    "Investigate changing sales, unavailable variants, unusual refunds and stock movement without assembling a spreadsheet.",
  path: "/use-cases",
});
export default function Page() {
  return (
    <CommerceMarketing
      heading={"A daily check.\nA clearer next move."}
      intro={
        "Investigate changing sales, unavailable variants, unusual refunds and stock movement without assembling a spreadsheet."
      }
    />
  );
}
