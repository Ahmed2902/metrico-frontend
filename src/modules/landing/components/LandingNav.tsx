"use client";

import "../landing-dark.css";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";

const links = [
  ["Product", "/#product"],
  ["Solutions", "/use-cases"],
  ["Integrations", "/integrations"],
  ["Pricing", "/pricing"],
  ["Resources", "/guides"],
] as const;

export function LandingNav({ tone = "light" }: { tone?: "light" | "dark" } = {}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => { if (window.innerWidth > 1024) setOpen(false); };
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  if (tone === "dark") {
    return (
      <header className="lp-nav">
        <nav className="lp-nav-inner" aria-label="Primary navigation">
          <div className="lp-nav-brand"><Brand href="/" compact tone="light" /></div>
          <div className="lp-nav-links">
            {links.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}
          </div>
          <div className="lp-nav-actions">
            <Link className="lp-nav-demo" href="/demo">View demo</Link>
            <TrackedLink className="lp-btn lp-btn-primary lp-btn-sm" href="/install" event="hero_install_click" properties={{ origin: "navigation" }}>Install on Shopify</TrackedLink>
          </div>
          <button className="lp-nav-toggle" type="button" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} aria-controls="landing-mobile-menu" onClick={() => setOpen((value) => !value)}>
            <span className="lp-sr">{open ? "Close" : "Open"} navigation</span>
            <span className="lp-nav-bars" aria-hidden="true" data-open={open || undefined}><i /><i /></span>
          </button>
        </nav>
        {open ? (
          <div id="landing-mobile-menu" className="lp-nav-menu">
            <nav aria-label="Mobile navigation">
              {links.map(([label, href]) => <Link href={href} key={href} onClick={() => setOpen(false)}>{label}</Link>)}
            </nav>
            <div className="lp-nav-menu-actions">
              <Link className="lp-btn lp-btn-secondary" href="/demo" onClick={() => setOpen(false)}>View demo</Link>
              <TrackedLink className="lp-btn lp-btn-primary" href="/install" event="hero_install_click" properties={{ origin: "mobile_navigation" }} onPointerDown={() => setOpen(false)}>Install on Shopify</TrackedLink>
            </div>
          </div>
        ) : null}
      </header>
    );
  }

  return (
    <header className="public-navigation metrico-navigation sticky top-0 z-50 text-[#24282d]">
      <nav
        className="metrico-navigation-inner"
        aria-label="Primary navigation"
      >
        <div className="shrink-0"><Brand href="/" compact /></div>

        <div className="hidden items-center gap-7 lg:flex" aria-label="Public navigation">
          {links.map(([label, href]) => (
            <Link
              className="text-sm font-medium text-[#24282d] transition-colors duration-200 hover:text-[#24282d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#355cde] focus-visible:ring-offset-4"
              href={href}
              key={href}
            >
              {label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-3 lg:flex">
          <Link className="px-2 py-2 text-sm font-medium text-[#555962] transition-colors hover:text-[#24282d]" href="/demo">View demo</Link>
          <TrackedLink
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#24282d] px-5 text-sm font-semibold !text-white shadow-[0_8px_22px_rgba(17,18,22,0.14)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#25272d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#355cde] focus-visible:ring-offset-2"
            href="/install"
            event="hero_install_click"
            properties={{ origin: "navigation" }}
          >
            Install on Shopify
          </TrackedLink>
        </div>

        <button
          className="grid h-10 w-10 place-items-center rounded-xl border border-black/[0.08] bg-[#f8f8f6] text-[#24282d] transition-colors hover:bg-[#f0f0ed] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#355cde] lg:hidden"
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
        <div id="landing-mobile-menu" className="mx-auto mt-2 max-w-[1180px] rounded-[18px] border border-black/[0.07] bg-white p-5 shadow-[0_18px_45px_rgba(17,18,22,0.10)] lg:hidden">
          <nav className="grid" aria-label="Mobile navigation">
            {links.map(([label, href]) => (
              <Link className="border-b border-[#ececea] px-1 py-4 text-base font-semibold text-[#25272d] last:border-b-0" href={href} key={href} onClick={() => setOpen(false)}>{label}</Link>
            ))}
          </nav>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Link className="rounded-xl border border-[#dedfe2] bg-white px-5 py-3 text-center text-sm font-semibold text-[#25272d]" href="/demo" onClick={() => setOpen(false)}>View demo</Link>
            <TrackedLink
              className="rounded-xl bg-[#24282d] px-5 py-3 text-center text-sm font-semibold !text-white"
              href="/install"
              event="hero_install_click"
              properties={{ origin: "mobile_navigation" }}
              onPointerDown={() => setOpen(false)}
            >
              Install on Shopify
            </TrackedLink>
          </div>
        </div>
      ) : null}
    </header>
  );
}
