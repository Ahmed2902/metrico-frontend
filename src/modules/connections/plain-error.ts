import { ApiRequestError } from "@/shared/lib/api-core";
import { plainMessage } from "@/shared/lib/plain-message";

export { plainMessage };

/** What to tell a merchant when a connection request failed. A message the server wrote for a refused request (a 4xx) is shown as it is. Anything else (a server fault, a network failure, a code or a path) is never shown. */
export function plainError(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError && error.status >= 400 && error.status < 500 && error.serverMessage) return plainMessage(error.message, fallback);
  return `${fallback} Try again, or contact support if it keeps happening.`;
}
