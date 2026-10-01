import { GlossaryHub } from "@/modules/marketing-site/GlossaryHub";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";

export const metadata = buildPublicMetadata({
  title: "Ecommerce Advertising & Shopify Analytics Glossary",
  description: "Definitions for ROAS, MER, CPA, CPM, CPC, CTR, AOV, contribution margin, attribution windows, pixels, CAPI, frequency, and conversion rate.",
  path: "/glossary",
  keywords: ["ecommerce glossary", "advertising glossary", "Shopify analytics terms", "ROAS definition", "MER definition"],
});

export default function GlossaryPage() {
  return <GlossaryHub />;
}
