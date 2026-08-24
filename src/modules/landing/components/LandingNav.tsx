"use client";

import { useEffect, useState } from "react";
import { logout as logoutRequest, refreshAccessToken } from "@/modules/auth/auth.api";
import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";

const links = [
  ["Product", "#product"],
  ["How it works", "#how-it-works"],
  ["Use cases", "#use-cases"],
  ["Pricing", "#pricing"],
  ["FAQ", "#faq"],
] as const;

const darkText = { color: "#09090b" } as const;

type SessionState = "checking" | "guest" | "authenticated";

export function LandingNav() {
  const [open, setOpen] = useState(false);
  const [sessionState, setSessionState] = useState<SessionState>("checking");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    void refreshAccessToken()
      .then(() => {
        if (active) setSessionState("authenticated");
      })
      .catch(() => {
        if (active) setSessionState("guest");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 1024) setOpen(false);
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

  async function logout() {
    setLoggingOut(true);
    try {
      await logoutRequest();
    } finally {
      setLoggingOut(false);
      setSessionState("guest");
      setOpen(false);
    }
  }

  const authenticated = sessionState === "authenticated";

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0b0b0b]/95 text-white backdrop-blur-xl">
      <nav className="mx-auto flex h-[72px] max-w-[1460px] items-center justify-between gap-5 px-6 lg:px-9" aria-label="Primary navigation">
        <div className="shrink-0 text-white"><Brand href="#top" compact /></div>

        <div className="hidden items-center gap-1 lg:flex" aria-label="Landing sections">
          {links.map(([label, href]) => (
            <a className="rounded-full px-4 py-2 text-sm font-medium text-zinc-400 transition-all duration-200 hover:bg-white/[0.055] hover:text-white" href={href} key={href}>{label}</a>
          ))}
        </div>

        <div className="hidden min-w-[220px] items-center justify-end gap-2 lg:flex" aria-live="polite">
          {authenticated ? (
            <>
              <a className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-300 transition-all duration-200 hover:bg-white/[0.055] hover:text-white" href="/app/overview">Operations</a>
              <button
                className="inline-flex min-h-10 items-center rounded-full border border-white/15 px-5 text-sm font-semibold text-white transition-all duration-200 hover:border-white/30 hover:bg-white/[0.06] disabled:opacity-50"
                type="button"
                disabled={loggingOut}
                onClick={() => void logout()}
              >
                {loggingOut ? "Logging out…" : "Logout"}
              </button>
            </>
          ) : sessionState === "checking" ? (
            <div className="h-10 w-[190px] animate-pulse rounded-full bg-white/[0.06]" aria-label="Checking session" />
          ) : (
            <>
              <a className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-300 transition-all duration-200 hover:bg-white/[0.055] hover:text-white" href="/login">Sign in</a>
              <TrackedLink
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-100"
                style={darkText}
                href="/signup"
                event="hero_install_click"
                properties={{ origin: "navigation" }}
              >
                <span style={darkText}>Get started</span><span style={darkText} aria-hidden="true">↗</span>
              </TrackedLink>
            </>
          )}
        </div>

        <button
          className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-white transition-all duration-200 hover:border-white/25 hover:bg-white/[0.07] lg:hidden"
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
        <div id="landing-mobile-menu" className="border-t border-white/10 bg-[#0b0b0b] px-6 py-5 text-white lg:hidden">
          <div className="mx-auto max-w-[1460px] rounded-3xl border border-white/10 bg-[#141414] p-4 shadow-2xl shadow-black/30">
            <nav className="grid gap-1" aria-label="Mobile navigation">
              {links.map(([label, href]) => (
                <a className="rounded-2xl px-4 py-3 text-base font-medium text-zinc-300 transition-all duration-200 hover:bg-white/[0.06] hover:text-white" href={href} key={href} onClick={() => setOpen(false)}>{label}</a>
              ))}
            </nav>
            <div className="mt-4 grid gap-2 border-t border-white/10 pt-4 sm:grid-cols-2">
              {authenticated ? (
                <>
                  <a className="rounded-full border border-white/15 px-5 py-3 text-center text-sm font-semibold text-white" href="/app/overview" onClick={() => setOpen(false)}>Operations</a>
                  <button className="rounded-full bg-white px-5 py-3 text-center text-sm font-semibold text-[#09090b] disabled:opacity-50" type="button" disabled={loggingOut} onClick={() => void logout()}>{loggingOut ? "Logging out…" : "Logout"}</button>
                </>
              ) : sessionState === "checking" ? (
                <div className="col-span-full h-12 animate-pulse rounded-full bg-white/[0.06]" aria-label="Checking session" />
              ) : (
                <>
                  <a className="rounded-full border border-white/15 px-5 py-3 text-center text-sm font-semibold text-white" href="/login" onClick={() => setOpen(false)}>Sign in</a>
                  <TrackedLink
                    className="rounded-full bg-white px-5 py-3 text-center text-sm font-semibold"
                    style={darkText}
                    href="/signup"
                    event="hero_install_click"
                    properties={{ origin: "mobile_navigation" }}
                    onPointerDown={() => setOpen(false)}
                  >
                    <span style={darkText}>Get started</span> <span style={darkText} aria-hidden="true">↗</span>
                  </TrackedLink>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
