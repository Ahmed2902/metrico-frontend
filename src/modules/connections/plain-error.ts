import { ApiRequestError } from "@/shared/lib/api-core";

/** What to tell a merchant when a connection request failed. A message the server wrote for a refused request (a 4xx) is shown as it is. Anything else (a server fault, a network failure, a code or a path) is never shown. */
export function plainError(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError && error.status >= 400 && error.status < 500 && error.message && !/^[A-Z0-9_]+$/.test(error.message) && !error.message.includes("/v1/")) return error.message;
  return `${fallback} Try again, or contact support if it keeps happening.`;
}
