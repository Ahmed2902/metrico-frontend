/* What a merchant reads when something fails: always a sentence, never a code, a path or a bare status number. The code itself stays on the error object for logic and monitoring. */
const CODE = /\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b/;
const CODE_IN_BRACKETS = /\s*[([][A-Z][A-Z0-9]*_[A-Z0-9_]+[)\]]/g;

/** A stored reason starts with its code: "EMAIL_DELIVERY_FAILED: Email delivery failed". */
const CODE_FIRST = /^[A-Z][A-Z0-9]*_[A-Z0-9_]+:\s+/;

/** A message the server wrote, shown only when it reads like a sentence for a person. A code or a path is replaced by the fallback. */
export function plainMessage(message: string | null | undefined, fallback: string): string {
  const text = message?.trim().replace(CODE_FIRST, "").replace(CODE_IN_BRACKETS, "").trim();
  if (!text || /^[A-Z0-9_]+$/.test(text) || text.includes("/v1/") || CODE.test(text)) return fallback;
  return text;
}

/** The sentence for a failed request whose answer carried no readable message. */
export function statusMessage(status: number): string {
  if (status === 401) return "Your session has ended. Open Metrico from Shopify again.";
  if (status === 403) return "You do not have access to this.";
  if (status === 404) return "This could not be found.";
  if (status === 429) return "Too many requests in a short time. Wait a minute, then try again.";
  if (status >= 500) return "Something went wrong on our side. Try again in a moment.";
  return "This request was not accepted. Check what you entered and try again.";
}

export const UNREACHABLE_TEXT = "Metrico could not be reached. Check your connection, then try again.";
