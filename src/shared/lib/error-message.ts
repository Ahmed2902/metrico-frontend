import { plainMessage } from "./plain-message";

export function errorMessage(error: unknown, fallback = "Request failed") {
  return error instanceof Error ? plainMessage(error.message, fallback) : fallback;
}
