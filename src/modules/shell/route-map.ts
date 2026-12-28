/*
 * Application route map (AHM-153). One place that says which of the eleven areas
 * every /app route belongs to. The sidebar, the active-state logic and the redirect
 * test all read this file.
 *
 * - AREAS: the final menu, in order, with sub-items where a screen has tabs.
 * - REAL_ROUTES: routes that render a page.
 * - LEGACY_REDIRECTS: old routes that redirect (the page file calls redirectWorkspace
 *   with exactly this target). A test walks src/app/app and fails if a page is in neither list.
 */

export type NavIconName =
  | "overview" | "analytics" | "spark" | "inventory" | "products" | "customers" | "collections"
  | "orders" | "locations" | "ads" | "campaigns" | "creatives" | "matrix" | "reports"
  | "quality" | "activity" | "integrations" | "settings";

/** The server's switch for the cash forecast: the Finance tab, the line on Home and every text that names it. Off for every store until it is ready to come back. */
export const CASH_FORECAST_FLAG = "cash-forecast";

/** The server's switch for the monthly profit and loss. Off for every store until it is ready. */
export const PROFIT_AND_LOSS_FLAG = "profit-and-loss";
/** Finance > Who owes what. */
export const WHO_OWES_WHAT_FLAG = "who-owes-what";
/** Finance > VAT, and the VAT fields of expenses and purchases. */
export const VAT_FLAG = "vat-report";

export type AreaId =
  | "home" | "advisor" | "brain" | "ads" | "business" | "finance" | "tracking"
  | "orders" | "reports" | "connections" | "settings";

export type AreaChild = { label: string; href: string; /** The store flag that shows it. Hidden while it is off, loading or unreadable. */ flag?: string; /** Only on real data: the view does not exist in the demo store. */ liveOnly?: boolean };
export type Area = {
  id: AreaId;
  label: string;
  /** Canonical landing route of the area. */
  href: string;
  icon: NavIconName;
  children?: AreaChild[];
  /** Places inside its pages that have no menu entry of their own. The search finds them by name. */
  inside?: AreaChild[];
  /** Route prefixes (path segment boundary) that belong to this area. */
  prefixes: string[];
  /** The shell shows the shared filter bar on this area's pages. */
  sharedFilters?: boolean;
};

export const AREAS: Area[] = [
  { id: "home", label: "Home", href: "/app/overview", icon: "overview", prefixes: ["/app/overview"], sharedFilters: true },
  { id: "advisor", label: "Advisor", href: "/app/advisor", icon: "spark", prefixes: ["/app/advisor"], sharedFilters: true },
  { id: "brain", label: "Brain", href: "/app/brain", icon: "quality", prefixes: ["/app/brain"] },
  {
    id: "ads", label: "Ads", href: "/app/ads", icon: "ads", prefixes: ["/app/ads"],
    children: [
      { label: "Overview", href: "/app/ads" },
      { label: "Creatives", href: "/app/ads?tab=creatives" },
      { label: "Regions", href: "/app/ads?tab=regions" },
    ],
  },
  {
    id: "business", label: "Business", href: "/app/business", icon: "analytics", sharedFilters: true,
    prefixes: ["/app/business", "/app/products", "/app/customers", "/app/inventory"],
    children: [
      { label: "Overview", href: "/app/business" },
      { label: "Products", href: "/app/business?tab=products" },
      { label: "Customers", href: "/app/business?tab=customers" },
      { label: "Funnel analysis", href: "/app/business?tab=funnel" },
      { label: "Delivery", href: "/app/business?tab=delivery" },
    ],
  },
  {
    id: "finance", label: "Finance", href: "/app/finance", icon: "orders", sharedFilters: true,
    prefixes: ["/app/finance", "/app/money", "/app/business-performance"],
    children: [
      { label: "Overview", href: "/app/finance" },
      { label: "Costs and expenses", href: "/app/finance?tab=expenses" },
      { label: "Profit and loss", href: "/app/finance?tab=profit-and-loss", flag: PROFIT_AND_LOSS_FLAG },
    ],
    inside: [
      { label: "Who owes what", href: "/app/finance?open=owes", flag: WHO_OWES_WHAT_FLAG },
      { label: "Cash forecast", href: "/app/finance?view=cash", flag: CASH_FORECAST_FLAG },
      { label: "What to order", href: "/app/finance?tab=expenses&view=order" },
      { label: "Cost settings", href: "/app/finance?tab=expenses&view=settings" },
      { label: "All salaries and bills", href: "/app/finance?tab=expenses&view=settings&part=all" },
      { label: "Returns to check", href: "/app/finance?tab=expenses&view=settings&part=returns" },
      { label: "VAT", href: "/app/finance?tab=expenses&view=settings&part=vat", flag: VAT_FLAG },
    ],
  },
  {
    id: "tracking", label: "Tracking", href: "/app/tracking", icon: "activity",
    prefixes: ["/app/behavior", "/app/attribution", "/app/tracking"],
    children: [
      { label: "Event delivery", href: "/app/tracking" },
      { label: "Storefront funnel", href: "/app/tracking?tab=funnel" },
      { label: "Attribution", href: "/app/tracking?tab=attribution" },
    ],
  },
  {
    id: "orders", label: "Orders", href: "/app/orders", icon: "orders", prefixes: ["/app/orders"],
    children: [
      { label: "Orders", href: "/app/orders" },
      { label: "Delivery outcomes", href: "/app/orders?tab=delivery" },
    ],
  },
  {
    id: "reports", label: "Reports", href: "/app/reports", icon: "reports", prefixes: ["/app/reports"],
    children: [
      { label: "Library", href: "/app/reports" },
      { label: "Saved views", href: "/app/reports?tab=views" },
      { label: "Scheduled", href: "/app/reports?tab=scheduled" },
      { label: "Data quality", href: "/app/reports?tab=quality" },
    ],
  },
  {
    id: "connections", label: "Connections", href: "/app/integrations", icon: "integrations", prefixes: ["/app/integrations", "/app/developer"],
    children: [
      { label: "Data sources", href: "/app/integrations" },
      { label: "AI connections", href: "/app/integrations?tab=ai" },
    ],
  },
  {
    id: "settings", label: "Settings", href: "/app/settings", icon: "settings", prefixes: ["/app/settings", "/app/testing", "/app/design-system"],
    children: [
      { label: "General", href: "/app/settings" },
      { label: "Costs", href: "/app/settings?tab=costs" },
      { label: "Shipping source", href: "/app/settings?tab=shipping" },
      { label: "Team", href: "/app/settings?tab=team" },
      { label: "Billing", href: "/app/settings?tab=billing" },
      { label: "Testing", href: "/app/testing" },
    ],
  },
];

/** Routes that render a page. Dynamic segments are written in brackets. */
export const REAL_ROUTES: Record<string, AreaId> = {
  "/app/overview": "home",
  "/app/advisor": "advisor",
  "/app/brain": "brain",
  "/app/ads": "ads",
  "/app/ads/ads/[adId]": "ads",
  "/app/tracking": "tracking",
  "/app/business": "business",
  "/app/business/products/[productId]": "business",
  "/app/finance": "finance",
  "/app/customers": "business",
  "/app/money": "finance",
  "/app/orders": "orders",
  "/app/reports": "reports",
  "/app/integrations": "connections",
  "/app/settings": "settings",
  "/app/testing": "settings",
  "/app/design-system": "settings",
  "/app/design-system/kit": "settings",
};

/**
 * Old route -> new route. Targets keep the query string (redirectWorkspace).
 * `/app/intelligence*`, `/app/recommendations`, `/app/insights` and `/app/reports/briefs`
 * still land on Home, which holds the advice today; 01.5 (Advisor) retargets them to /app/advisor.
 */
export const LEGACY_REDIRECTS: Record<string, string> = {
  "/app": "/app/overview",
  "/app/products": "/app/business?tab=products",
  "/app/business-performance": "/app/money?tab=performance",
  "/app/activity": "/app/settings",
  "/app/billing": "/app/settings?tab=billing",
  "/app/developer/mcp": "/app/integrations?tab=ai",
  "/app/settings/inventory": "/app/business?tab=products&view=inventory",
  "/app/settings/data-quality": "/app/integrations",
  "/app/settings/data-quality/commerce": "/app/integrations",
  "/app/settings/data-quality/advertising": "/app/integrations",
  "/app/events": "/app/integrations",
  "/app/inventory": "/app/business?tab=products&view=inventory",
  "/app/locations": "/app/business?tab=products&view=inventory",
  "/app/inventory/availability": "/app/business?tab=products&view=inventory",
  "/app/analytics": "/app/reports",
  "/app/analytics/overview": "/app/reports",
  "/app/analytics/sales": "/app/reports",
  "/app/analytics/acquisition": "/app/reports",
  "/app/analytics/merchandising": "/app/reports",
  "/app/analytics/performance": "/app/reports",
  "/app/analytics/refunds": "/app/reports",
  "/app/analytics/discounts": "/app/reports",
  "/app/analytics/products": "/app/reports",
  "/app/analytics/inventory": "/app/business?tab=products&view=inventory",
  "/app/reports/briefs": "/app/reports",
  "/app/intelligence": "/app/overview",
  "/app/intelligence/commerce": "/app/overview",
  "/app/intelligence/opportunities": "/app/overview",
  "/app/intelligence/risks": "/app/overview",
  "/app/intelligence/advertising": "/app/overview",
  "/app/intelligence/advertising/risks": "/app/overview",
  "/app/intelligence/baskets": "/app/business?tab=products",
  "/app/intelligence/product-ads": "/app/business?tab=products",
  "/app/intelligence/product-ads/[productId]": "/app/business?tab=products&productId=[productId]",
  "/app/recommendations": "/app/overview",
  "/app/insights": "/app/overview",
  "/app/orders/[orderId]": "/app/orders?orderId=[orderId]",
  "/app/products/[productId]": "/app/business?tab=products&productId=[productId]",
  "/app/products/[productId]/economics": "/app/business?tab=products&productId=[productId]",
  "/app/collections": "/app/business?tab=products",
  "/app/collections/[collectionId]": "/app/business?tab=products",
  "/app/mappings": "/app/ads?tab=creatives",
  "/app/ads/campaigns": "/app/ads?tab=campaigns",
  "/app/ads/ads": "/app/ads?tab=creatives",
  "/app/ads/meta": "/app/ads?tab=campaigns",
  "/app/ads/tiktok": "/app/ads?tab=campaigns",
  "/app/ads/groups": "/app/ads?tab=campaigns",
  "/app/ads/ad-sets": "/app/ads?tab=campaigns",
  "/app/ads/ad-sets/[adSetId]": "/app/ads?tab=campaigns",
  "/app/ads/campaigns/[campaignId]": "/app/ads?tab=campaigns",
  "/app/ads/creatives": "/app/ads?tab=creatives",
  "/app/ads/creatives/[creativeId]": "/app/ads?tab=creatives",
  "/app/ads/mappings": "/app/ads?tab=creatives",
  "/app/ads/product-links": "/app/ads?tab=creatives",
  "/app/behavior": "/app/tracking?tab=funnel",
  "/app/behavior/sessions": "/app/tracking?tab=funnel",
  "/app/behavior/sessions/[sessionId]": "/app/tracking?tab=funnel&sessionId=[sessionId]",
  "/app/behavior/journeys": "/app/tracking?tab=funnel",
  "/app/behavior/journeys/[anonymousVisitorId]": "/app/tracking?tab=funnel",
  "/app/attribution": "/app/tracking?tab=attribution",
};

function matches(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function areaForPath(pathname: string): Area {
  const path = pathname.split("?")[0]!.replace(/\/+$/, "") || "/";
  // Longest prefix wins so /app/ads/... never falls into a shorter match.
  let best: { area: Area; length: number } | null = null;
  for (const area of AREAS)
    for (const prefix of area.prefixes)
      if (matches(path, prefix) && (!best || prefix.length > best.length)) best = { area, length: prefix.length };
  return best?.area ?? AREAS[0]!;
}

/** Turn a concrete path into its route pattern, e.g. /app/orders/123 -> /app/orders/[orderId]. */
export function matchRoutePattern(pathname: string): string | null {
  const path = pathname.split("?")[0]!.replace(/\/+$/, "") || "/";
  for (const pattern of [...Object.keys(REAL_ROUTES), ...Object.keys(LEGACY_REDIRECTS)]) {
    const regex = new RegExp(`^${pattern.replace(/\[[^\]]+\]/g, "[^/]+")}$`);
    if (regex.test(path)) return pattern;
  }
  return null;
}

/** Where an old URL ends up (path only), or null when the URL is not a legacy route. */
export function resolveLegacyRoute(pathname: string): string | null {
  const pattern = matchRoutePattern(pathname);
  if (!pattern || !(pattern in LEGACY_REDIRECTS)) return null;
  const target = LEGACY_REDIRECTS[pattern]!;
  const path = pathname.split("?")[0]!.replace(/\/+$/, "");
  const values = [...path.matchAll(/[^/]+/g)].map((m) => m[0]);
  const names = [...pattern.matchAll(/[^/]+/g)].map((m) => m[0]);
  return target.replace(/\[[^\]]+\]/g, (token) => values[names.indexOf(token)] ?? token);
}

export function areaShowsSharedFilters(pathname: string) {
  // Business, Finance and Advisor carry their own date control in the page header.
  if (/^\/app\/(business|finance|advisor)(\/|$)/.test(pathname.split("?")[0]!)) return false;
  return Boolean(areaForPath(pathname).sharedFilters);
}
