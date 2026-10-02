"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";

const links = [
  ["Product", "/features"],
  ["Integrations", "/integrations"],
  ["Pricing", "/pricing"],
  ["Resources", "/guides"],
] as const;

export function LandingNav() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => { if (window.innerWidth > 1024) setOpen(false); };
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    return () => { window.removeEventListener("resize", handleResize); window.removeEventListener("keydown", handleKeyDown); };
  }, []);

  return (
    <header className="public-navigation sticky top-0 z-50 border-b border-[#e4e5e7] bg-[#fafaf8]/95 text-[#17181b] backdrop-blur-xl">
      <nav className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between gap-5 px-5 sm:px-6 lg:px-8" aria-label="Primary navigation">
        <div className="shrink-0"><Brand href="/" /></div>

        <div className="hidden items-center gap-8 lg:flex" aria-label="Public navigation">
          {links.map(([label, href]) => (
            <Link
              className="text-sm font-medium text-[#5f636a] transition-colors duration-200 hover:text-[#17181b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#536fd7] focus-visible:ring-offset-4"
              href={href}
              key={href}
            >
              {label}
            </Link>
          ))}
        </div>

        <div className="hidden min-w-[220px] items-center justify-end gap-4 lg:flex">
          <TrackedLink
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#d9dade] bg-white px-4 text-sm font-semibold text-[#303238] transition-colors hover:bg-[#f4f5f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#536fd7] focus-visible:ring-offset-2"
            href="#product"
            event="hero_demo_click"
            properties={{ origin: "navigation" }}
          >
            View product
          </TrackedLink>
          <TrackedLink
            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#17181b] px-5 text-sm font-semibold !text-white transition-colors hover:bg-[#2d2f34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#536fd7] focus-visible:ring-offset-2"
            href="/install"
            event="hero_install_click"
            properties={{ origin: "navigation" }}
          >
            Install on Shopify
          </TrackedLink>
        </div>

        <button
          className="grid h-10 w-10 place-items-center rounded-lg border border-[#d9dade] bg-white text-[#17181b] transition-colors hover:bg-[#f4f5f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#536fd7] lg:hidden"
          type="button"
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
          aria-controls="landing-mobile-menu"
          onClick={() => setOpen((value) => !value)}
        >
          <span className="sr-only">{open ? "Close" : "Open"} navigation</span>
          <span className="relative block h-4 w-5" aria-hidden="true">
            <i className={`absolute left-0 top-1 h-px w-5 bg-current transition-transform duration-200 ${open ? "translate-y-1.5 rotate-45" : ""}`} />
            <i className={`absolute bottom-1 left-0 h-px w-5 bg-current transition-transform duration-200 ${open ? "-translate-y-1.5 -rotate-45" : ""}`} />
          </span>
        </button>
      </nav>

      {open ? (
        <div id="landing-mobile-menu" className="border-t border-[#e4e5e7] bg-[#fafaf8] px-5 py-5 text-[#17181b] lg:hidden">
          <div className="mx-auto max-w-[1240px]">
            <nav className="grid" aria-label="Mobile navigation">
              {links.map(([label, href]) => (
                <Link className="border-b border-[#e4e5e7] px-1 py-4 text-lg font-medium" href={href} key={href} onClick={() => setOpen(false)}>{label}</Link>
              ))}
              <Link className="border-b border-[#e4e5e7] px-1 py-4 text-lg font-medium" href="/use-cases" onClick={() => setOpen(false)}>Use cases</Link>
              <Link className="border-b border-[#e4e5e7] px-1 py-4 text-lg font-medium" href="/faq" onClick={() => setOpen(false)}>FAQ</Link>
            </nav>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <TrackedLink
                className="rounded-lg border border-[#d9dade] bg-white px-5 py-3 text-center text-sm font-semibold text-[#303238]"
                href="#product"
                event="hero_demo_click"
                properties={{ origin: "mobile_navigation" }}
                onPointerDown={() => setOpen(false)}
              >
                View product
              </TrackedLink>
              <TrackedLink
                className="rounded-lg bg-[#17181b] px-5 py-3 text-center text-sm font-semibold !text-white"
                href="/install"
                event="hero_install_click"
                properties={{ origin: "mobile_navigation" }}
                onPointerDown={() => setOpen(false)}
              >
                Install on Shopify
              </TrackedLink>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
