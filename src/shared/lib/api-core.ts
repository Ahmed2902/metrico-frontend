import { DEMO_READ_ONLY_TEXT, isBlockedInDemo } from "./demo-guard";
import { MONEY_ROUTE, RESTRICTED_TEXT, markMoneyRestricted, moneyAllowed, withoutEmptyDates } from "./money-access";
import { apiRequestUrl } from "./api-url";
import { UNREACHABLE_TEXT, plainMessage, statusMessage } from "./plain-message";

export class ApiRequestError extends Error {
  status: number;
  code?: string;
  details?: unknown;
  shopifySessionRetry = false;
  /** The server wrote this message for a person. False when it sent only a code or nothing, and a general sentence stands in. */
  serverMessage = true;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type ErrorPayload = {
  message?: string;
  code?: string;
  details?: unknown;
  error?: string | { message?: string; code?: string; details?: unknown };
};

export async function sendRequest<T>(
  path: string,
  init: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;
  if (init.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  // Demo data never writes to the real store.
  if (isBlockedInDemo(init.method ?? "GET", path)) throw new ApiRequestError(DEMO_READ_ONLY_TEXT, 422, "DEMO_DATA_READ_ONLY");
  const url = apiRequestUrl(path);
  const request = { ...init, headers, credentials: "omit" as const };
  // Azure revision rollouts can cause short-lived network / 502-504 failures.
  // Only retry reads and Shopify's idempotent session bootstrap. All other
  // writes, auth failures, and explicit aborts are returned immediately.
  const method = (init.method ?? "GET").toUpperCase();
  const safeToRetry = (method === "GET" || method === "HEAD" ||
    (method === "POST" && path === "/v1/integrations/shopify/session/bootstrap"))
    && init.body == null;
  let response: Response | undefined;
  // The server's demo data pool can be full for a few seconds (503 DEMO_BUSY). A read waits for a slot instead of failing at once.
  let busyRetries = 0;
  for (let attempt = 0; attempt <= (safeToRetry ? 2 : 0); attempt++) {
    if (init.signal?.aborted) throw init.signal.reason ?? new DOMException("Aborted", "AbortError");
    try {
      response = await fetch(url, request);
      if (safeToRetry && response.status === 503 && busyRetries < 3) {
        const code = await response.clone().json().then((b: { code?: string; error?: { code?: string } } | null) => b?.code ?? b?.error?.code).catch(() => undefined);
        if (code === "DEMO_BUSY") { busyRetries++; attempt--; await new Promise((resolve) => setTimeout(resolve, 900)); continue; }
      }
      if (![502, 503, 504].includes(response.status) || attempt === 2 || !safeToRetry) break;
    } catch (error) {
      if (!safeToRetry || !(error instanceof TypeError) || attempt === 2 || init.signal?.aborted) {
        // The browser's own words ("Failed to fetch") mean nothing to a merchant.
        if (error instanceof TypeError && !init.signal?.aborted) throw new Error(UNREACHABLE_TEXT, { cause: error });
        throw error;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
  }
  if (!response) throw new Error("Metrico API is temporarily unavailable. Please retry.");

  // The server marks every answer it had to strip money from. From then on the screens treat money as not available.
  const moneyRemoved = response.headers.get("X-Metrico-Money-Restricted") === "1";
  if (moneyRemoved) markMoneyRestricted();
  if (response.status === 204) return undefined as T;

  const body = await response.json().catch(() => null) as (T & ErrorPayload) | ErrorPayload | null;
  if (!response.ok) {
    const nested = typeof body?.error === "object" && body.error !== null ? body.error : undefined;
    const written = plainMessage(body?.message ?? nested?.message ?? (typeof body?.error === "string" ? body.error : undefined), "");
    const message = written || statusMessage(response.status);
    // A 403 on a money route for a role that may not see money is not a failure: it reads as one plain state.
    const restricted = response.status === 403 && MONEY_ROUTE.test(path.split("#")[0] ?? path);
    const busy = (body?.code ?? nested?.code) === "DEMO_BUSY";
    const error = new ApiRequestError(restricted ? RESTRICTED_TEXT : busy ? "The demo data is busy right now. Try again in a moment." : message, response.status, restricted ? "MONEY_RESTRICTED" : (body?.code ?? nested?.code), body?.details ?? nested?.details);
    error.serverMessage = Boolean(written) || restricted || busy;
    error.shopifySessionRetry = response.headers.get('X-Shopify-Retry-Invalid-Session-Request') === '1';
    throw error;
  }

  // The header is not readable on every server, so the role counts too.
  return (moneyRemoved || !moneyAllowed() ? withoutEmptyDates(body) : body) as T;
}
