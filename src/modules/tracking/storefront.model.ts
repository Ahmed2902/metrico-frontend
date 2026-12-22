import { guardMoney } from "@/shared/lib/money-access";
import type { Rates, SessionSummary, Stages, SourceLabel } from "./storefront.api";

/* Words and formatting for the storefront funnel, sessions and first-party attribution. Pure functions. Unknown is never 0. */

export const count = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
export const percent = (fraction: number) => `${(fraction * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
export const rateText = (r: number | null) => (r === null ? "Unknown" : percent(r));
export const money = guardMoney((n: number, currency: string) => `${currency} ${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`);
export const orUnknown = (n: number | null, fmt: (n: number) => string) => (n === null ? "Unknown" : fmt(n));

/** The funnel as steps, each with the share of the step before (null when that step is empty). */
export function funnelSteps(s: Stages, r: Rates) {
  return [
    { key: "sessions", label: "Sessions", value: s.sessions, rate: null as number | null },
    { key: "productViewSessions", label: "Viewed a product", value: s.productViewSessions, rate: s.sessions > 0 ? s.productViewSessions / s.sessions : null },
    { key: "addToCartSessions", label: "Added to cart", value: s.addToCartSessions, rate: r.viewToCart },
    { key: "checkoutStartedSessions", label: "Started checkout", value: s.checkoutStartedSessions, rate: r.cartToCheckout },
    { key: "purchaseSessions", label: "Linked to a Shopify order", value: s.purchaseSessions, rate: r.checkoutToPurchase },
  ];
}

/** How far a session got, as one word. */
export function reached(s: Pick<SessionSummary, "stages" | "purchase">): string {
  if (s.purchase.linked) return "Purchase";
  if (s.stages.checkoutCompleted) return "Checkout completed";
  if (s.stages.checkoutStarted) return "Checkout";
  if (s.stages.addToCart) return "Cart";
  if (s.stages.productView) return "Product";
  return "Landed";
}

export const duration = (seconds: number) => (seconds < 60 ? `${seconds} s` : `${Math.round(seconds / 60)} min`);

/** The design system's channel key for a source, or null when it is not an ad platform. */
export function adChannel(s: Pick<SourceLabel, "paid" | "provider">): "meta" | "tiktok" | "google" | null {
  if (!s.paid) return null;
  if (s.provider === "META" || s.provider === "INSTAGRAM") return "meta";
  if (s.provider === "TIKTOK") return "tiktok";
  if (s.provider === "GOOGLE") return "google";
  return null;
}

export const STATE_LABEL = { attributed: "Credited to a visit", directOnly: "Direct only", noTouches: "No visits seen", noEvidence: "No evidence yet" } as const;
export const STATE_HELP = {
  attributed: "A non-direct visit before the order won.",
  directOnly: "Every visit in the window was direct.",
  noTouches: "The pixel saw nothing for this visitor in the window.",
  noEvidence: "Placed before attribution evidence was recorded, or without a linked storefront session.",
} as const;

/** Path steps as text: "Meta ads > Direct". */
/** A step the server sends as a code (UNKNOWN, PAID_SOCIAL) reads as words. */
export const pathText = (steps: string[]) => steps.map((s) => (/^[A-Z][A-Z_]*$/.test(s) ? flagText(s) : s)).join(" → ");
export const flagText = (code: string) => code.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
