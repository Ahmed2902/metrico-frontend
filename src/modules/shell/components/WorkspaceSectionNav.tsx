"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { activePrimaryNavItem, childActive } from "../navigation";

const MARKETING_SCOPE_KEYS = ["provider", "accountId", "currency", "from", "to", "days"] as const;

export function WorkspaceSectionNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const workspace = activePrimaryNavItem(pathname);
  if (!workspace?.children?.length) return null;

  return (
    <nav className="stride-workspace-tabs" aria-label={`${workspace.label} views`}>
      {workspace.children.map((child) => {
        const active = childActive(pathname, child.href);
        const href = workspace.href === "/app/ads"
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
