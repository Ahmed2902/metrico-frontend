/* Value states every screen and API must use (START HERE v2, section 5).
   Pure logic, no React, so it can be unit tested and shared with API clients. */

export type ValueSource = "shopify" | "bosta" | "manual" | "estimated";

export type ValueState<T = number> =
  | { kind: "number"; value: T | null | undefined; source?: ValueSource }
  | { kind: "unknown" }
  | { kind: "estimated"; value: T | null | undefined; basis?: string }
  | { kind: "assumed"; value: T | null | undefined }
  | { kind: "courier-confirmed"; value: T | null | undefined }
  | { kind: "connect-courier" };

export type ValueDisplay = {
  /** What the merchant reads. Never "0" or "" for a missing value. */
  text: string;
  /** State label shown next to the number; null for a plain Shopify number. */
  label: string | null;
  tone: "neutral" | "unknown" | "estimated" | "assumed" | "confirmed" | "action";
  /** True when the number itself is not shown. */
  isPlaceholder: boolean;
  /** Machine-readable state for tests, styling and screen readers. */
  state: ValueState["kind"];
};

export const SOURCE_LABELS: Record<ValueSource, string> = {
  shopify: "Shopify",
  bosta: "Bosta",
  manual: "Manual",
  estimated: "Estimated",
};

export const UNKNOWN_TEXT = "Unknown";
export const CONNECT_COURIER_TEXT = "Connect a courier to see this";

export function isMissing(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === "number" && !Number.isFinite(value)) || (typeof value === "string" && value.trim() === "");
}

const defaultFormat = (value: number | string) => (typeof value === "number" ? value.toLocaleString("en-US") : String(value));

export function describeValue<T extends number | string = number>(
  state: ValueState<T>,
  format: (value: T) => string = defaultFormat as (value: T) => string,
): ValueDisplay {
  const unknown = (): ValueDisplay => ({ text: UNKNOWN_TEXT, label: null, tone: "unknown", isPlaceholder: true, state: "unknown" });
  switch (state.kind) {
    case "unknown":
      return unknown();
    case "connect-courier":
      return { text: CONNECT_COURIER_TEXT, label: null, tone: "action", isPlaceholder: true, state: "connect-courier" };
    case "number":
      if (isMissing(state.value)) return unknown();
      return { text: format(state.value as T), label: state.source ? SOURCE_LABELS[state.source] : null, tone: "neutral", isPlaceholder: false, state: "number" };
    case "estimated":
      if (isMissing(state.value)) return unknown();
      return { text: format(state.value as T), label: "Estimated", tone: "estimated", isPlaceholder: false, state: "estimated" };
    case "assumed":
      if (isMissing(state.value)) return unknown();
      return { text: format(state.value as T), label: "Assumed", tone: "assumed", isPlaceholder: false, state: "assumed" };
    case "courier-confirmed":
      if (isMissing(state.value)) return unknown();
      return { text: format(state.value as T), label: "Courier-confirmed", tone: "confirmed", isPlaceholder: false, state: "courier-confirmed" };
  }
}
