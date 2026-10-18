import { CommerceMarketing } from "@/modules/commerce/CommerceMarketing";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";
export const metadata = buildPublicMetadata({
  title: "Metrico — Demo",
  description:
    "The illustrative example below shows how Metrico presents an observation, supporting numbers and a practical next check. Example data is not a customer result.",
  path: "/demo",
});
export default function Page() {
  return (
    <CommerceMarketing
      heading={"A closer look at\nyour next move."}
      intro={
        "The illustrative example below shows how Metrico presents an observation, supporting numbers and a practical next check. Example data is not a customer result."
      }
    />
  );
}
