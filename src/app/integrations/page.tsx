import { CommerceMarketing } from "@/modules/commerce/CommerceMarketing";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";
export const metadata = buildPublicMetadata({
  title: "Metrico — Integrations",
  description:
    "Install Metrico through Shopify. No advertising-account approval, spreadsheet import, costs or supplier information are required for the core product.",
  path: "/integrations",
});
export default function Page() {
  return (
    <CommerceMarketing
      heading={"One connection.\nYour Shopify store."}
      intro={
        "Install Metrico through Shopify. No advertising-account approval, spreadsheet import, costs or supplier information are required for the core product."
      }
    />
  );
}
