import { withQuery } from "@/shared/lib/query";
import type { AnalyticsListQuery, AnalyticsRange } from "./analytics.types";

export function analyticsRangePath(path: string, query: AnalyticsRange = {}) {
  return withQuery(path, {
    days: query.days,
    from: query.from,
    to: query.to,
  });
}

export function analyticsListPath(path: string, query: AnalyticsListQuery = {}) {
  return withQuery(path, {
    days: query.days,
    from: query.from,
    to: query.to,
    page: query.page,
    limit: query.limit,
  });
}

export function analyticsRangeKey(query: AnalyticsRange = {}) {
  return `${query.from ?? "auto"}:${query.to ?? "auto"}:${query.days ?? 30}`;
}

export function analyticsListKey(query: AnalyticsListQuery = {}) {
  return `${analyticsRangeKey(query)}:${query.page ?? 1}:${query.limit ?? 50}`;
}
