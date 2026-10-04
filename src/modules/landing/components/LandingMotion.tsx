"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef } from "react";

type Killable = { kill: () => void };
type GsapTween = Killable & { scrollTrigger?: Killable };
type GsapLike = {
  registerPlugin: (...plugins: unknown[]) => void;
  fromTo: (target: Element | Element[], from: Record<string, unknown>, to: Record<string, unknown>) => GsapTween;
};

declare global {
  interface Window {
    gsap?: GsapLike;
    ScrollTrigger?: unknown;
  }
}

export function LandingMotion() {
  const cleanupRef = useRef<(() => void) | null>(null);
  const initializedRef = useRef(false);

  const initialize = useCallback(() => {
    if (initializedRef.current || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    if (!gsap || !ScrollTrigger) return;

    initializedRef.current = true;
    gsap.registerPlugin(ScrollTrigger);

    const owned: Killable[] = [];

    document.querySelectorAll<HTMLElement>("#outcomes article").forEach((card) => {
      const tween = gsap.fromTo(
        card,
        { opacity: 0.55, y: 30, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          ease: "none",
          scrollTrigger: {
            trigger: card,
            start: "top 92%",
            end: "top 72%",
            scrub: 0.45,
          },
        },
      );
      owned.push(tween);
      if (tween.scrollTrigger) owned.push(tween.scrollTrigger);
    });

    const demo = document.querySelector<HTMLElement>("[data-demo-shell]");
    if (demo) {
      const tween = gsap.fromTo(
        demo,
        { opacity: 0.72, y: 34, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          ease: "none",
          scrollTrigger: {
            trigger: demo,
            start: "top 92%",
            end: "top 68%",
            scrub: 0.45,
          },
        },
      );
      owned.push(tween);
      if (tween.scrollTrigger) owned.push(tween.scrollTrigger);
    }

    cleanupRef.current = () => {
      owned.reverse().forEach((item) => item.kill());
      initializedRef.current = false;
    };
  }, []);

  useEffect(() => () => cleanupRef.current?.(), []);

  return (
    <>
      <Script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js" strategy="afterInteractive" onReady={initialize} />
      <Script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/ScrollTrigger.min.js" strategy="afterInteractive" onReady={initialize} />
    </>
  );
}
