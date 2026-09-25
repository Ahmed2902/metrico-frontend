"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const items = [
  { label: "All decisions", href: "/app/intelligence" },
  { label: "Opportunities", href: "/app/intelligence/opportunities" },
  { label: "Risks", href: "/app/intelligence/risks" },
] as const;

const scopeKeys = ["provider", "accountId", "currency", "from", "to", "days"] as const;

export function IntelligenceNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const exact = items.find((item) => pathname === item.href);
  const activeHref = exact?.href ?? items
    .filter((item) => item.href !== "/app/intelligence" && pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? "/app/intelligence";
  const preserved = new URLSearchParams();
  for (const key of scopeKeys) {
    const value = searchParams.get(key);
    if (value) preserved.set(key, value);
  }
  const query = preserved.toString();

  return (
    <nav className="analytics-subnav" aria-label="Decision views">
      {items.map((item) => {
        const href = query ? `${item.href}?${query}` : item.href;
        return (
          <Link key={item.href} className={activeHref === item.href ? "active" : ""} href={href}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
