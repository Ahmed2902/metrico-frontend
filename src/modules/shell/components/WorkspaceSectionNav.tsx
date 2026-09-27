"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activePrimaryNavItem, childActive } from "../navigation";

export function WorkspaceSectionNav() {
  const pathname = usePathname();
  const workspace = activePrimaryNavItem(pathname);
  if (!workspace?.children?.length) return null;

  return (
    <nav className="stride-workspace-tabs" aria-label={`${workspace.label} views`}>
      {workspace.children.map((child) => {
        const active = childActive(pathname, child.href);
        return (
          <Link
            key={child.href}
            href={child.href}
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
