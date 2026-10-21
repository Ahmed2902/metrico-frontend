import type { UnifiedQualityItem } from "@/modules/analytics/unified-analytics.types";

/** Merchant explanations for backend evidence codes. Never imply missing reports equal zero delivery. */
export function evidenceGuidance(item: UnifiedQualityItem): { title: string; explanation: string } {
  const channel = item.provider === "META" ? "Meta" : item.provider === "TIKTOK" ? "TikTok" : "Advertising";
  switch (item.code) {
    case "MISSING_PAID_MEDIA_EVIDENCE": {
      const current = item.status === "BLOCKED";
      return {
        title: current ? "Current-period reports missing" : "Previous-period reports missing",
        explanation: `${channel} has no trusted daily reports for this account in the ${current ? "selected" : "comparison"} period. The account might have no delivered ads, or its reporting sync may need attention. We cannot assume spend was zero.`,
      };
    }
    case "STALE_SYNC":
      return {
        title: "Advertising sync needs refreshing",
        explanation: `${channel} reporting has not synced recently. Refresh the connected account to bring its reporting data up to date.`,
      };
    case "UNAVAILABLE_REACH":
      return {
        title: "Unique reach cannot be calculated",
        explanation: "Reach counts unique people. Adding daily reach would count some people more than once, so we show it as unavailable until the provider returns a trustworthy period total.",
      };
    case "CURRENCY_MISMATCH":
      return {
        title: "Store and advertising currencies differ",
        explanation: "Shopify and ad-account amounts use different currencies. Metrico displays them separately instead of inventing an exchange rate or misleading blended return.",
      };
    case "MISSING_ACCOUNT_CURRENCY":
      return {
        title: "Ad-account currency is unknown",
        explanation: "The provider has not supplied this account's currency, so Metrico cannot combine its spend with Shopify revenue.",
      };
    case "FAILED_SYNC":
      return {
        title: "Last advertising sync failed",
        explanation: `${channel} could not finish its latest reporting sync. Check the connection and retry before relying on its metrics.`,
      };
    case "PARTIAL_SYNC":
      return {
        title: "Reporting sync only partially completed",
        explanation: `${channel} returned some but not all requested data. Refresh the integration before comparing results across dates.`,
      };
    case "PROVIDER_NOT_CONNECTED":
      return { title: "Advertising account not connected", explanation: `Connect ${channel} to read its campaign and performance data.` };
    case "SELECTED_ACCOUNT_EVIDENCE_MISSING":
      return { title: "Selected account cannot be read", explanation: "An authorized advertising account has no usable normalized reporting record. Refresh the account selection and sync." };
    default:
      return {
        title: item.code.replace(/_/g, " ").toLowerCase().replace(/^./, (first) => first.toUpperCase()),
        explanation: item.message,
      };
  }
}

export function summarizeMarketingEvidence(items: UnifiedQualityItem[]) {
  const codes = new Set(items.map((item) => item.code));
  const reasons: string[] = [];
  if (items.some((item) => item.code === "MISSING_PAID_MEDIA_EVIDENCE" && item.status === "BLOCKED")) {
    reasons.push("No trusted daily advertising reports were returned for some selected accounts in this period. That does not prove zero ad spend.");
  } else if (codes.has("MISSING_PAID_MEDIA_EVIDENCE")) {
    reasons.push("The previous period has incomplete advertising reports, so period comparisons cannot be trusted.");
  }
  if (codes.has("STALE_SYNC") || codes.has("FAILED_SYNC") || codes.has("PARTIAL_SYNC")) {
    reasons.push("One or more ad-account reporting syncs need attention. Check Connections and refresh them.");
  }
  if (codes.has("CURRENCY_MISMATCH") || codes.has("MISSING_ACCOUNT_CURRENCY")) {
    reasons.push("Shopify revenue and advertising spend cannot be combined when their currencies are different or unknown.");
  }
  if (codes.has("UNAVAILABLE_REACH")) {
    reasons.push("Unique reach is unavailable because adding daily reach would count people more than once.");
  }
  return reasons.length ? reasons : ["Some required advertising evidence is unavailable. Review the affected account and reporting period."];
}

/** Fold repeated account-specific warnings without losing which provider or period is affected. */
export function compactEvidenceGuidance(items: UnifiedQualityItem[]) {
  const groups = new Map<string, { item: UnifiedQualityItem; count: number }>();
  for (const item of items) {
    const key = JSON.stringify([item.code, item.status, item.provider ?? "ALL", item.message, item.metrics ?? {}]);
    const group = groups.get(key);
    if (group) group.count += 1;
    else groups.set(key, { item, count: 1 });
  }
  return Array.from(groups.values());
}
