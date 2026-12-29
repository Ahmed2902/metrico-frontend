import { onlyAsks } from "./demo-guard";
import { demoScenario, isDemoSource, requestDataMode } from "@/modules/demo/demo-mode";
import { watchDemoRead } from "@/modules/demo/demo-wait";
import { stripBetaLabels } from "./provider-label";
import { getAccessToken } from "@/modules/auth/auth.store";
import {
  developmentAutoSessionEnabled,
  ensureDevelopmentAutoSession,
} from "@/modules/session/dev-session";
import { getShopifyIdToken, getShopifySessionKey } from "@/modules/shopify/shopify-app";
import { clearApiResourceCache } from "./api-resource-cache";
import { ApiRequestError, sendRequest } from "./api-core";
import { apiRequestUrl } from "./api-url";
import { UNREACHABLE_TEXT, plainMessage, statusMessage } from "./plain-message";

const inFlightGets = new Map<string, Promise<unknown>>();

export type ApiOptions = {
  retryOnUnauthorized?: boolean;
  invalidateResourceCache?: boolean;
  /** This read is answered by the server's demo data while the store is on the demo data source (a supported read surface only). Findings and ads follow the data source on their own. */
  serverDemo?: boolean;
};

export function clearApiClientReadState() {
  inFlightGets.clear();
  clearApiResourceCache();
}

async function requestToken() {
  if (developmentAutoSessionEnabled()) {
    return (await ensureDevelopmentAutoSession()).accessToken;
  }
  return getShopifyIdToken();
}

async function execute<T>(path: string, init: RequestInit, retry: boolean): Promise<T> {
  const token = await requestToken();

  try {
    return await sendRequest<T>(path, init, token);
  } catch (error) {
    if (developmentAutoSessionEnabled()) {
      if (!(error instanceof ApiRequestError) || error.status !== 401 || !retry) throw error;
      const session = await ensureDevelopmentAutoSession(true);
      return sendRequest<T>(path, init, session.accessToken);
    }

    if (
      !(error instanceof ApiRequestError)
      || error.status !== 401
      || !error.shopifySessionRetry
      || !retry
    ) {
      throw error;
    }

    return sendRequest<T>(path, init, await getShopifyIdToken());
  }
}

export function api<T>(path: string, init: RequestInit = {}, options: ApiOptions = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const storeIdOfPath = /^\/v1\/stores\/([^/?]+)/.exec(path)?.[1];
  const mode = requestDataMode(path);
  // Capture the mode before token refresh/async work, preventing a late live response from
  // being interpreted as demo (or the reverse) during a toggle.
  if (mode === "demo" && !onlyAsks(method, path) && !["GET", "HEAD", "OPTIONS"].includes(method)) {
    return Promise.reject(new ApiRequestError("Demo data cannot be changed. Switch to Real data to make changes.", 409, "DEMO_READ_ONLY"));
  }
  if (mode === "demo") {
    const headers = new Headers(init.headers);
    headers.set("X-Metrico-Data-Mode", "demo");
    // The server builds a different demo store for each scenario, so it must be told which one.
    if (isDemoSource(storeIdOfPath)) headers.set("X-Metrico-Demo-Scenario", demoScenario(storeIdOfPath));
    init = { ...init, headers };
  }
  const canCoalesce = method === "GET" && init.body === undefined && init.signal === undefined;
  const request = () => execute<T>(path, init, options.retryOnUnauthorized !== false).catch((error: unknown) => {
    if (error instanceof ApiRequestError && error.code === "DEMO_UNSUPPORTED_SURFACE") throw new ApiRequestError("This is not part of the demo. Switch to Real data to see it.", error.status, error.code);
    throw error;
  }).then((response) => {
    const result = stripBetaLabels(response);
    if (mode === "demo") {
      const envelope = result as { items?: unknown; dataMode?: { mode?: string; simulated?: boolean; readOnly?: boolean; responseShape?: string } } | null;
      const metadata = envelope?.dataMode;
      if (metadata?.mode !== "DEMO" || metadata.simulated !== true || metadata.readOnly !== true) {
        throw new ApiRequestError("The demo data could not be read. Try again in a moment.", 502, "DEMO_RESPONSE_REQUIRED");
      }
      // Demo array endpoints carry their label in an envelope. Preserve the live API's
      // array contract without unwrapping ordinary paginated reports that also have items.
      if (metadata.responseShape === "ARRAY") {
        if (!Array.isArray(envelope?.items)) {
          throw new ApiRequestError("The server returned an invalid demo list.", 502, "DEMO_RESPONSE_REQUIRED");
        }
        return envelope.items as T;
      }
    }
    return result;
  });

  if (!canCoalesce) {
    return request().then((result) => {
      if (options.invalidateResourceCache !== false && !["GET", "HEAD", "OPTIONS"].includes(method)) {
        clearApiClientReadState();
      }
      return result;
    });
  }

  const sessionKey = developmentAutoSessionEnabled()
    ? `dev-auto:${getAccessToken() ? "authenticated" : "bootstrapping"}`
    : getShopifySessionKey();
  // The demo scenario builds a different dataset, so it is part of what a shared in-flight read means.
  const key = `${sessionKey}\n${mode}${mode === "demo" ? `:${demoScenario(storeIdOfPath)}` : ""}\n${path}`;
  const existing = inFlightGets.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const pending = (mode === "demo" ? watchDemoRead(request()) : request()).finally(() => {
    if (inFlightGets.get(key) === pending) inFlightGets.delete(key);
  });
  inFlightGets.set(key, pending);
  return pending;
}

export { ApiRequestError } from "./api-core";



export type ApiFile = { blob: Blob; filename: string | null; total: number | null };

/** A file download (CSV, Excel, PDF): the same sign-in and error handling as `api`, but the body is a file, not JSON. */
export async function apiFile(path: string, init: RequestInit = {}): Promise<ApiFile> {
  // The server makes the files of the demo store too. Any other download is made from the real store, so there is none while the demo is on screen.
  const demo = requestDataMode(path) === "demo", storeId = /^\/v1\/stores\/([^/?]+)/.exec(path)?.[1];
  if (demo && !/^\/v1\/stores\/[^/]+\/exports\//.test(path)) throw new ApiRequestError("Files are made from your real data. Switch to Real data to download one.", 409, "DEMO_UNSUPPORTED_SURFACE");
  const run = async (token: string | null) => {
    const headers = new Headers(init.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (demo) { headers.set("X-Metrico-Data-Mode", "demo"); if (isDemoSource(storeId)) headers.set("X-Metrico-Demo-Scenario", demoScenario(storeId)); }
    return fetch(apiRequestUrl(path), { ...init, headers, credentials: "omit" }).catch((error: unknown) => {
      throw error instanceof TypeError ? new Error(UNREACHABLE_TEXT, { cause: error }) : error;
    });
  };
  let response = await run(await requestToken());
  if (response.status === 401 && developmentAutoSessionEnabled()) response = await run((await ensureDevelopmentAutoSession(true)).accessToken);
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string; code?: string; details?: unknown; error?: string | { message?: string; code?: string } } | null;
    const nested = typeof body?.error === "object" && body.error !== null ? body.error : undefined;
    throw new ApiRequestError(plainMessage(body?.message ?? nested?.message ?? (typeof body?.error === "string" ? body.error : undefined), statusMessage(response.status)), response.status, body?.code ?? nested?.code, body?.details);
  }
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const star = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
  const plain = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
  const total = Number(response.headers.get("X-Export-Total"));
  return { blob: await response.blob(), filename: star ? decodeURIComponent(star) : (plain ?? null), total: response.headers.get("X-Export-Total") !== null && Number.isFinite(total) ? total : null };
}
