"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { activePrimaryNavItem, childActive } from "../navigation";

const MARKETING_SCOPE_KEYS = ["source", "provider", "accountId", "currency", "from", "to", "days"] as const;

export function WorkspaceSectionNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const workspace = activePrimaryNavItem(pathname);
  if (!workspace?.children?.length) return null;

  // The consolidated analytics screen still owns its in-view tabs. Suppressing the shell tabs
  // there avoids two competing navigation planes; other Analytics child routes use shell tabs.
  if (["/app/analytics", "/app/analytics/products", "/app/analytics/acquisition", "/app/analytics/inventory"].includes(pathname)) return null;

  const workspaceKey = workspace.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <nav
      className={`stride-workspace-tabs stride-workspace-tabs-${workspaceKey}`}
      aria-label={`${workspace.label} views`}
      data-workspace={workspaceKey}
    >
      {workspace.children.map((child) => {
        const active = childActive(pathname, child.href);
        const href = workspace.href === "/app/ads"
          ? preserveMarketingScope(child.href, searchParams)
          : child.href;
        return (
          <Link
            key={child.href}
            href={searchParams.get("source") === "make" && ["/app/ads/creatives", "/app/intelligence/product-ads", "/app/mappings"].includes(child.href) ? child.href : href}
            className={active ? "stride-workspace-tab active" : "stride-workspace-tab"}
            aria-current={active ? "page" : undefined}
          >
            {child.label}
          </Link>
        );
      })}
    </nav>
  );
}

function preserveMarketingScope(pathname: string, searchParams: ReadonlyURLSearchParams) {
  const next = new URLSearchParams();
  for (const key of MARKETING_SCOPE_KEYS) {
    const value = searchParams.get(key);
    if (value) next.set(key, value);
  }
  const query = next.toString();
  return query ? `${pathname}?${query}` : pathname;
}

type ReadonlyURLSearchParams = ReturnType<typeof useSearchParams>;
