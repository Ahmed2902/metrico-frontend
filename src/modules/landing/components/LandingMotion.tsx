"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef } from "react";

type Killable = { kill: () => void };
type ScrollTriggerLike = {
  create: (config: Record<string, unknown>) => Killable;
};
type GsapTween = Killable & { scrollTrigger?: Killable };
type GsapLike = {
  registerPlugin: (...plugins: unknown[]) => void;
  fromTo: (target: Element | Element[], from: Record<string, unknown>, to: Record<string, unknown>) => GsapTween;
};

declare global {
  interface Window {
    gsap?: GsapLike;
    ScrollTrigger?: ScrollTriggerLike;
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
    const desktop = window.matchMedia("(min-width: 1024px)").matches;

    document.querySelectorAll<HTMLElement>("[data-stack-card]").forEach((card) => {
      const tween = gsap.fromTo(
        card,
        { scale: 0.9, opacity: 0.38, y: 60 },
        {
          scale: 1,
          opacity: 1,
          y: 0,
          ease: "none",
          scrollTrigger: {
            trigger: card,
            start: "top 92%",
            end: "top 34%",
            scrub: 0.8,
          },
        },
      );
      owned.push(tween);
      if (tween.scrollTrigger) owned.push(tween.scrollTrigger);
    });

    document.querySelectorAll<HTMLElement>("#outcomes article").forEach((card) => {
      const tween = gsap.fromTo(
        card,
        { opacity: 0.35, y: 36, scale: 0.96 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          ease: "none",
          scrollTrigger: {
            trigger: card,
            start: "top 94%",
            end: "top 68%",
            scrub: 0.6,
          },
        },
      );
      owned.push(tween);
      if (tween.scrollTrigger) owned.push(tween.scrollTrigger);
    });

    if (desktop) {
      const section = document.querySelector<HTMLElement>("[data-gsap-split]");
      const pin = section?.querySelector<HTMLElement>("[data-gsap-pin]");
      if (section && pin) {
        owned.push(
          ScrollTrigger.create({
            trigger: section,
            pin,
            start: "top top+=112",
            end: "bottom bottom-=150",
            pinSpacing: false,
          }),
        );
      }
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
