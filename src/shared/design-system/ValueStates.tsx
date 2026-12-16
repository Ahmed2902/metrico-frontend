import Link from "next/link";
import type { ReactNode } from "react";
import { RestrictedValue } from "./Restricted";
import { RESTRICTED_TEXT } from "@/shared/lib/money-access";
import { describeValue, CONNECT_COURIER_TEXT, SOURCE_LABELS, type ValueSource, type ValueState } from "./value-state";

/** Small pill used for source and state labels. */
export function StateBadge({ tone, children }: { tone: "neutral" | "unknown" | "estimated" | "assumed" | "confirmed" | "action" | "preview"; children: ReactNode }) {
  return <span className={`mx-state mx-state-${tone}`}>{children}</span>;
}

/** Source label: Shopify, Bosta, Manual or Estimated. */
export function SourceLabel({ source }: { source: ValueSource }) {
  return <span className="mx-source" data-source={source}>{SOURCE_LABELS[source]}</span>;
}

/** Shown wherever the merchant must connect a courier. Links to Connections. */
export function ConnectCourierPrompt({ href = "/app/integrations" }: { href?: string }) {
  return (
    <Link className="mx-connect-courier" href={href} data-value-state="connect-courier">
      {CONNECT_COURIER_TEXT}
    </Link>
  );
}

export function UnknownValue() {
  return <span className="mx-unknown" data-value-state="unknown" title="This data should exist but is missing">Unknown</span>;
}

/** Page badge for screens still reading demo data. */
export function PreviewDataBadge() {
  return (
    <span className="mx-state mx-state-preview" data-testid="preview-data-badge" title="This screen shows demo data, not your store's real numbers">
      Preview data
    </span>
  );
}

/**
 * The one way to render a metric value. Unknown / missing values render the word
 * "Unknown" — never 0 and never an empty string. The value-state badges (Estimated, Assumed, Courier-confirmed) are not drawn: the state stays in the data and the
 * number is shown as it is. Only a neutral source label (Shopify, Manual) remains.
 */
export function Value<T extends number | string = number>({ state, format }: { state: ValueState<T>; format?: (value: T) => string }) {
  const display = describeValue(state, format);
  if (display.state === "connect-courier") return <ConnectCourierPrompt />;
  if (display.state === "unknown") return <UnknownValue />;
  // A money figure the role may not see reads as one plain state, with no "Assumed" or "Estimated" badge next to it.
  if (display.text === RESTRICTED_TEXT) return <RestrictedValue />;
  return (
    <span className="mx-value" data-value-state={display.state}>
      <span className="mx-value-number">{display.text}</span>
      {display.label && display.tone === "neutral" ? <StateBadge tone="neutral">{display.label}</StateBadge> : null}
    </span>
  );
}
