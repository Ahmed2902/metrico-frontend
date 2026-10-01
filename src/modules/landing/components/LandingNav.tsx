"use client";

import { useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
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
  const [loggingOut, setLoggingOut] = useState(false);
  const { ready, user, logout: logoutSession } = useSession();

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 1024) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function logout() {
    setLoggingOut(true);
    try {
      await logoutSession();
    } finally {
      setLoggingOut(false);
      setOpen(false);
    }
  }

  const authenticated = Boolean(user);

  return (
    <header className="sticky top-0 z-50 border-b border-[#e5e5e1] bg-[#fafaf8]/95 text-[#202124] backdrop-blur-xl">
      <nav className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between gap-5 px-5 sm:px-6 lg:px-8" aria-label="Primary navigation">
        <div className="shrink-0"><Brand href="/" compact /></div>

        <div className="hidden items-center gap-7 lg:flex" aria-label="Public navigation">
          {links.map(([label, href]) => (
            <a className="text-sm font-medium text-[#595d64] transition-colors duration-200 hover:text-[#202124] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4668d8] focus-visible:ring-offset-4" href={href} key={href}>{label}</a>
          ))}
        </div>

        <div className="hidden min-w-[220px] items-center justify-end gap-4 lg:flex" aria-live="polite">
          {authenticated ? (
            <>
              <a className="text-sm font-semibold text-[#595d64] transition-colors hover:text-[#202124]" href="/app/overview">Open Stride</a>
              <button className="inline-flex min-h-10 items-center rounded-lg border border-[#d7d7d2] px-4 text-sm font-semibold text-[#202124] transition-colors hover:bg-white disabled:opacity-50" type="button" disabled={loggingOut} onClick={() => void logout()}>{loggingOut ? "Logging out…" : "Logout"}</button>
            </>
          ) : !ready ? (
            <div className="h-10 w-[172px] animate-pulse rounded-lg bg-[#eeeeea]" aria-label="Checking session" />
          ) : (
            <TrackedLink className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#202124] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#34363a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4668d8] focus-visible:ring-offset-2" href="/install" event="hero_install_click" properties={{ origin: "navigation" }}>Install on Shopify</TrackedLink>
          )}
        </div>

        <button className="grid h-10 w-10 place-items-center rounded-lg border border-[#d7d7d2] bg-white text-[#202124] transition-colors hover:bg-[#f3f3ef] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4668d8] lg:hidden" type="button" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} aria-controls="landing-mobile-menu" onClick={() => setOpen((value) => !value)}>
          <span className="sr-only">{open ? "Close" : "Open"} navigation</span>
          <span className="relative block h-4 w-5" aria-hidden="true"><i className={`absolute left-0 top-1 h-px w-5 bg-current transition-transform duration-200 ${open ? "translate-y-1.5 rotate-45" : ""}`} /><i className={`absolute bottom-1 left-0 h-px w-5 bg-current transition-transform duration-200 ${open ? "-translate-y-1.5 -rotate-45" : ""}`} /></span>
        </button>
      </nav>

      {open ? (
        <div id="landing-mobile-menu" className="border-t border-[#e5e5e1] bg-[#fafaf8] px-5 py-5 text-[#202124] lg:hidden">
          <div className="mx-auto max-w-[1240px]">
            <nav className="grid" aria-label="Mobile navigation">
              {links.map(([label, href]) => <a className="border-b border-[#e5e5e1] px-1 py-4 text-lg font-medium text-[#202124]" href={href} key={href} onClick={() => setOpen(false)}>{label}</a>)}
              <a className="border-b border-[#e5e5e1] px-1 py-4 text-lg font-medium text-[#202124]" href="/use-cases" onClick={() => setOpen(false)}>Use cases</a>
              <a className="border-b border-[#e5e5e1] px-1 py-4 text-lg font-medium text-[#202124]" href="/faq" onClick={() => setOpen(false)}>FAQ</a>
            </nav>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {authenticated ? (
                <><a className="rounded-lg border border-[#d7d7d2] px-5 py-3 text-center text-sm font-semibold" href="/app/overview" onClick={() => setOpen(false)}>Open Stride</a><button className="rounded-lg bg-[#202124] px-5 py-3 text-center text-sm font-semibold text-white disabled:opacity-50" type="button" disabled={loggingOut} onClick={() => void logout()}>{loggingOut ? "Logging out…" : "Logout"}</button></>
              ) : !ready ? (
                <div className="col-span-full h-12 animate-pulse rounded-lg bg-[#eeeeea]" aria-label="Checking session" />
              ) : (
                <TrackedLink className="rounded-lg bg-[#202124] px-5 py-3 text-center text-sm font-semibold text-white sm:col-span-2" href="/install" event="hero_install_click" properties={{ origin: "mobile_navigation" }} onPointerDown={() => setOpen(false)}>Install on Shopify</TrackedLink>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
