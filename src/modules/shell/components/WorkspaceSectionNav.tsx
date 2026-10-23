"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { activePrimaryNavItem, childActive } from "../navigation";

const MARKETING_SCOPE_KEYS = ["source", "provider", "accountId", "currency", "from", "to", "days", "period"] as const;

export function WorkspaceSectionNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const workspace = activePrimaryNavItem(pathname);
  if (!workspace?.children?.length) return null;

  // Analytics owns one shared eight-view navigation across all routes, including secondary analyses.
  // Events has its own Connections / Events / Testing navigation; don't attach Pixels tabs to it.
  if (
    pathname === "/app/analytics" ||
    pathname.startsWith("/app/analytics/") ||
    pathname === "/app/events" ||
    pathname.startsWith("/app/events/")
  ) return null;

  const workspaceKey = workspace.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <nav
      className={`stride-workspace-tabs stride-workspace-tabs-${workspaceKey}`}
      aria-label={`${workspace.label} views`}
      data-workspace={workspaceKey}
    >
      {workspace.children.map((child) => {
        const active = childActive(pathname, child.href);
        const href = workspace.href === "/app/ads" || workspace.href === "/app/intelligence"
          ? preserveMarketingScope(child.href, searchParams)
          : child.href;
        return (
          <Link
            key={child.href}
            href={href}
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

