import { withQuery } from "@/shared/lib/query";
import type { AnalyticsListQuery, AnalyticsRange } from "./analytics.types";

export type AnalyticsReadOptions = {
  fresh?: boolean;
};

type AccountScopedRange = AnalyticsRange & { accountId?: string };
type AccountScopedList = AnalyticsListQuery & { accountId?: string };

export function analyticsRangePath(
  path: string,
  query: AccountScopedRange = {},
  options: AnalyticsReadOptions = {},
) {
  return withQuery(path, {
    days: query.days,
    from: query.from,
    to: query.to,
    accountId: query.accountId,
    fresh: options.fresh ? "true" : undefined,
  });
}

export function analyticsListPath(path: string, query: AccountScopedList = {}) {
  return withQuery(path, {
    days: query.days,
    from: query.from,
    to: query.to,
    accountId: query.accountId,
    collectionId: query.collectionId,
    search: query.search,
    status: query.status,
    page: query.page,
    limit: query.limit,
  });
}

export function analyticsRangeKey(query: AccountScopedRange = {}) {
  return `${query.from ?? "auto"}:${query.to ?? "auto"}:${query.days ?? 30}:${query.accountId ?? "all-accounts"}`;
}

export function analyticsListKey(query: AccountScopedList = {}) {
  return `${analyticsRangeKey(query)}:${query.page ?? 1}:${query.limit ?? 50}`;
}
