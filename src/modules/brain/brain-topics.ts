/* The topics the backend counts in the Brain score, in words, and where each is filled in. */
export const TOPIC_LABEL: Record<string, string> = {
  BRAND_VOICE: "Brand voice", TARGET_MARGIN: "Target margin", TARGET_ROAS: "Target ROAS", MONTHLY_TARGET: "Monthly revenue target", RULES: "Rules you follow",
  SEASONALITY: "Busy and slow seasons", COMPETITORS: "Competitors", APPROVED_CLAIMS: "Approved ad claims", PERSONAS: "Typical customers", PRODUCT_FACTS: "Hero product facts", PRODUCT_COSTS: "Product costs",
};
/** The section card that holds each topic. Product costs live on Finance. */
export const TOPIC_SECTION: Record<string, string> = {
  BRAND_VOICE: "brand-voice", TARGET_MARGIN: "goals", TARGET_ROAS: "goals", MONTHLY_TARGET: "goals", RULES: "rules", SEASONALITY: "seasonality", COMPETITORS: "competitors",
  APPROVED_CLAIMS: "ad-policy", PERSONAS: "personas", PRODUCT_FACTS: "product-facts",
};
export const COSTS_HREF = "/app/finance?tab=expenses&view=settings";
export const sectionHref = (topic: string) => (topic === "PRODUCT_COSTS" ? COSTS_HREF : `#brain-${TOPIC_SECTION[topic] ?? ""}`);
