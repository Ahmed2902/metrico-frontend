"use client";

import { useEffect } from "react";

/* Scroll reveal for the landing page: elements marked data-reveal fade in and rise a few pixels once, as they enter the viewport.
   No external script. Nothing is hidden until this has run, and nothing is hidden at all for people who prefer reduced motion,
   so the page reads fully without JavaScript. */
export function LandingMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".lp-dark");
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).dataset.revealed = "true";
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    // Anything already on screen is shown straight away, so there is no flash.
    for (const el of items) {
      const top = el.getBoundingClientRect().top;
      if (top < window.innerHeight * 0.92) el.dataset.revealed = "true"; else observer.observe(el);
    }
    root.classList.add("lp-motion");
    return () => { observer.disconnect(); root.classList.remove("lp-motion"); };
  }, []);
  return null;
}
