"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { label: "Decision Feed", href: "/app/intelligence" },
  { label: "Opportunities", href: "/app/intelligence/opportunities" },
  { label: "Risks", href: "/app/intelligence/risks" },
  { label: "Product × Ads", href: "/app/intelligence/product-ads" },
] as const;

export function IntelligenceNav() {
  const pathname = usePathname();
  const exact = items.find((item) => pathname === item.href);
  const activeHref = exact?.href ?? items
    .filter((item) => item.href !== "/app/intelligence" && pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? "/app/intelligence";

  return (
    <nav className="analytics-subnav" aria-label="Intelligence views">
      {items.map((item) => (
        <Link key={item.href} className={activeHref === item.href ? "active" : ""} href={item.href}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
