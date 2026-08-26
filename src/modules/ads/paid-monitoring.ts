import type { MetaInsight, TikTokInsight } from "@/modules/advertising/advertising.types";

export type PaidMetric = {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
  currency: string | null;
  currencyConflict: boolean;
};

export type PaidSummary = PaidMetric & {
  roas: number | null;
  ctr: number | null;
  cpc: number | null;
};

export function dateWindow(days = 14) {
  const to = new Date();
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - (days - 1));
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

export function amount(value: string | number | null | undefined) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function metaActionTotal(actions: MetaInsight["actions"], preferred: string, fallback: string) {
  const purchaseRows = actions.filter((action) => action.actionType.toLowerCase().includes("purchase"));
  const preferredRows = purchaseRows.filter((action) => action.kind === preferred);
  const selected = preferredRows.length
    ? preferredRows
    : purchaseRows.filter((action) => action.kind === fallback);
  return selected.reduce((max, action) => Math.max(max, amount(action.value)), 0);
}

export function metaConversions(row: MetaInsight) {
  return metaActionTotal(row.actions, "CONVERSION", "ACTION");
}

export function metaConversionValue(row: MetaInsight) {
  return metaActionTotal(row.actions, "CONVERSION_VALUE", "ACTION_VALUE");
}

function emptyMetric(): PaidMetric {
  return {
    spend: 0,
    impressions: 0,
    clicks: 0,
    conversions: 0,
    conversionValue: 0,
    currency: null,
    currencyConflict: false,
  };
}

function registerCurrency(
  metric: PaidMetric,
  currency: string | null | undefined,
  monetaryAmount: number,
) {
  if (!currency) {
    if (monetaryAmount > 0) metric.currencyConflict = true;
    return;
  }
  if (metric.currency && metric.currency !== currency) metric.currencyConflict = true;
  if (!metric.currency) metric.currency = currency;
}

function finalize(metric: PaidMetric): PaidSummary {
  return {
    ...metric,
    roas:
      !metric.currencyConflict && metric.spend > 0 && metric.conversionValue > 0
        ? metric.conversionValue / metric.spend
        : null,
    ctr: metric.impressions > 0 ? (metric.clicks / metric.impressions) * 100 : null,
    cpc: !metric.currencyConflict && metric.clicks > 0 ? metric.spend / metric.clicks : null,
  };
}

function addMeta(metric: PaidMetric, row: MetaInsight) {
  const spend = amount(row.spend);
  const conversionValue = metaConversionValue(row);
  registerCurrency(metric, row.accountCurrency, spend + conversionValue);
  metric.spend += spend;
  metric.impressions += amount(row.impressions);
  metric.clicks += amount(row.clicks);
  metric.conversions += metaConversions(row);
  metric.conversionValue += conversionValue;
}

function addTikTok(metric: PaidMetric, row: TikTokInsight) {
  const spend = amount(row.spend);
  const conversionValue = amount(row.conversionValue);
  registerCurrency(metric, row.accountCurrency, spend + conversionValue);
  metric.spend += spend;
  metric.impressions += amount(row.impressions);
  metric.clicks += amount(row.clicks);
  metric.conversions += amount(row.conversions);
  metric.conversionValue += conversionValue;
}

export function summarizeMeta(items: MetaInsight[]): PaidSummary {
  const metric = emptyMetric();
  for (const row of items) addMeta(metric, row);
  return finalize(metric);
}

export function summarizeTikTok(items: TikTokInsight[]): PaidSummary {
  const metric = emptyMetric();
  for (const row of items) addTikTok(metric, row);
  return finalize(metric);
}

function aggregate<T>(
  items: T[],
  keyFor: (item: T) => string | null,
  add: (metric: PaidMetric, item: T) => void,
): Map<string, PaidSummary> {
  const metrics = new Map<string, PaidMetric>();
  for (const item of items) {
    const key = keyFor(item);
    if (!key) continue;
    const metric = metrics.get(key) ?? emptyMetric();
    add(metric, item);
    metrics.set(key, metric);
  }

  const summaries = new Map<string, PaidSummary>();
  for (const [key, metric] of metrics) summaries.set(key, finalize(metric));
  return summaries;
}

export function aggregateMeta(
  items: MetaInsight[],
  level: "campaign" | "adSet" | "ad",
): Map<string, PaidSummary> {
  return aggregate(
    items,
    (row) =>
      level === "campaign"
        ? row.campaign?.metaCampaignId ?? null
        : level === "adSet"
          ? row.adSet?.metaAdSetId ?? null
          : row.ad?.metaAdId ?? null,
    addMeta,
  );
}

export function aggregateTikTok(
  items: TikTokInsight[],
  level: "campaign" | "adGroup" | "ad",
): Map<string, PaidSummary> {
  return aggregate(
    items,
    (row) =>
      level === "campaign"
        ? row.campaign?.tiktokCampaignId ?? null
        : level === "adGroup"
          ? row.adGroup?.tiktokAdGroupId ?? null
          : row.ad?.tiktokAdId ?? null,
    addTikTok,
  );
}

export function isActiveStatus(status: string | null | undefined) {
  if (!status) return false;
  const normalized = status.toUpperCase();
  return (
    normalized === "ACTIVE" ||
    normalized === "ENABLE" ||
    normalized === "ENABLED" ||
    normalized === "STATUS_ENABLE"
  );
}
