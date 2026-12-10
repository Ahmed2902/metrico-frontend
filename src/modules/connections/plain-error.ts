import { ApiRequestError } from "@/shared/lib/api-core";

/** What to tell a merchant when a connection request failed. A message the server wrote for a refused request (a 4xx) is shown as it is. Anything else (a server fault, a network failure, a code or a path) is never shown. */
export function plainError(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError && error.status >= 400 && error.status < 500 && error.message && !/^[A-Z0-9_]+$/.test(error.message) && !error.message.includes("/v1/")) return error.message;
  return `${fallback} Try again, or contact support if it keeps happening.`;
}

/** A message the server wrote about what happened, shown only when it reads like a sentence for a person. A code or a path is replaced by the fallback. */
export function plainMessage(message: string | null | undefined, fallback: string): string {
  const text = message?.trim();
  if (!text || /^[A-Z0-9_]+$/.test(text) || text.includes("/v1/") || /\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b/.test(text)) return fallback;
  return text;
}
