import { storeApi } from "@/shared/lib/store-api";
import { calendarRangeInstants } from "@/shared/lib/calendar-range";
import type {
  PixelSessionDetail,
  PixelSessionList,
  PixelSessionListQuery,
  PixelVisitorJourney,
} from "./pixel-journey.types";

const base = "/pixel";

export function getPixelSessions(
  storeId: string,
  query: PixelSessionListQuery = {},
) {
  const params = new URLSearchParams();
  if (query.page != null) params.set("page", String(query.page));
  if (query.limit != null) params.set("limit", String(query.limit));
  const dates =
    query.from &&
    query.to &&
    /^\d{4}-\d{2}-\d{2}$/.test(query.from) &&
    /^\d{4}-\d{2}-\d{2}$/.test(query.to)
      ? calendarRangeInstants(query.from, query.to, query.timeZone)
      : query;
  if (dates.from) params.set("from", dates.from);
  if (dates.to) params.set("to", dates.to);
  if (query.source) params.set("source", query.source);
  if (query.metaAdExternalId)
    params.set("metaAdExternalId", query.metaAdExternalId);
  if (query.productExternalId)
    params.set("productExternalId", query.productExternalId);
  if (query.checkoutCompleted != null)
    params.set("checkoutCompleted", String(query.checkoutCompleted));
  const suffix = params.size ? `?${params.toString()}` : "";
  return storeApi<PixelSessionList>(storeId, `${base}/sessions${suffix}`);
}

export function getPixelSession(storeId: string, sessionId: string) {
  return storeApi<PixelSessionDetail>(
    storeId,
    `${base}/sessions/${encodeURIComponent(sessionId)}`,
  );
}

export function getPixelVisitorJourney(
  storeId: string,
  anonymousVisitorId: string,
  limit = 100,
) {
  const params = new URLSearchParams({ limit: String(limit) });
  return storeApi<PixelVisitorJourney>(
    storeId,
    `${base}/journeys/${encodeURIComponent(anonymousVisitorId)}?${params.toString()}`,
  );
}
