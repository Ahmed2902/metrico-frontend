"use client";

import { useEffect, useState } from "react";
import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";

const links = [
  ["Product", "#product"],
  ["How it works", "#how-it-works"],
  ["Use cases", "#use-cases"],
  ["Pricing", "#pricing"],
  ["FAQ", "#faq"],
] as const;

export function LandingNav() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 820) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("resize", handleResize);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <header className="landing-nav-wrap">
      <nav className="container-landing landing-nav" aria-label="Primary navigation">
        <Brand href="#top" compact />

        <div className="landing-nav-links" aria-label="Landing sections">
          {links.map(([label, href]) => <a href={href} key={href}>{label}</a>)}
        </div>

        <div className="landing-nav-actions">
          <a className="landing-nav-login" href="/login">Sign in</a>
          <TrackedLink className="landing-nav-cta" href="/signup" event="hero_install_click" properties={{ origin: "navigation" }}>
            Connect your store <span aria-hidden="true">↗</span>
          </TrackedLink>
        </div>

        <button
          className={`landing-menu-button${open ? " is-open" : ""}`}
          type="button"
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
          aria-controls="landing-mobile-menu"
          onClick={() => setOpen((value) => !value)}
        >
          <span />
          <span />
        </button>
      </nav>

      {open ? (
        <div id="landing-mobile-menu" className="landing-mobile-menu is-open">
          <div className="container-landing landing-mobile-menu-inner">
            <nav aria-label="Mobile navigation">
              {links.map(([label, href]) => <a href={href} key={href} onClick={() => setOpen(false)}>{label}</a>)}
            </nav>
            <div className="landing-mobile-actions">
              <a href="/login" onClick={() => setOpen(false)}>Sign in</a>
              <TrackedLink href="/signup" event="hero_install_click" properties={{ origin: "mobile_navigation" }} onPointerDown={() => setOpen(false)}>
                Connect your store <span aria-hidden="true">↗</span>
              </TrackedLink>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
