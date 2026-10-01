import { apiUrl } from "./api-url";

export class ApiRequestError extends Error {
  status: number;
  code?: string;
  details?: unknown;
  shopifySessionRetry = false;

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

  const response = await fetch(apiUrl(path), {
    ...init,
    headers,
    credentials: "omit",
  });

  if (response.status === 204) return undefined as T;

  const body = await response.json().catch(() => null) as (T & ErrorPayload) | ErrorPayload | null;
  if (!response.ok) {
    const nested = typeof body?.error === "object" && body.error !== null ? body.error : undefined;
    const message = body?.message ?? nested?.message ?? (typeof body?.error === "string" ? body.error : undefined) ?? `Request failed (${response.status})`;
    const error = new ApiRequestError(message, response.status, body?.code ?? nested?.code, body?.details ?? nested?.details);
    error.shopifySessionRetry = response.headers.get('X-Shopify-Retry-Invalid-Session-Request') === '1';
    throw error;
  }

  return body as T;
}
