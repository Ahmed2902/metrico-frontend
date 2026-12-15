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

/* The public site's navigation: dark, translucent, with a hairline under it. Shared by the home page and every public page. */
export function LandingNav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // At the top the header is clear; after a few pixels of scroll it gets a translucent fill and a blur.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  return (
    <header className="lp-nav" data-scrolled={scrolled || open || undefined}>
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
