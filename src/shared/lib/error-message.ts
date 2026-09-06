import { ApiRequestError } from "./api";

export function errorMessage(error: unknown, fallback = "Request failed") {
  if (error instanceof ApiRequestError) {
    return error.code ? `${error.message} (${error.code})` : error.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
