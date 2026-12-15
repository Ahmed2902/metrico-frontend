"use client";

import { useEffect, useRef, useState } from "react";

/* Steps through 0..total, one step every `stepMs`, holds the finished state for `holdMs`, then starts over.
   It only runs while the element is on screen, and it never runs for people who prefer reduced motion or without script:
   the first render and every one of those cases is the finished state (step === total), so nothing is ever left half drawn. */
export function useLoopingStep<T extends HTMLElement>(total: number, stepMs: number, holdMs: number) {
  const ref = useRef<T | null>(null);
  const [step, setStep] = useState(total);
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let current = 0;
    const tick = () => {
      current = current >= total ? 0 : current + 1;
      setStep(current);
      timer = setTimeout(tick, current >= total ? holdMs : stepMs);
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting && !running) {
        running = true; current = 0;
        setAnimated(true); setStep(0);
        timer = setTimeout(tick, stepMs);
      } else if (entry && !entry.isIntersecting && running) {
        running = false;
        if (timer) clearTimeout(timer);
        setAnimated(false); setStep(total);
      }
    }, { threshold: 0.3 });
    observer.observe(el);
    return () => { observer.disconnect(); if (timer) clearTimeout(timer); };
  }, [total, stepMs, holdMs]);

  return { ref, step, animated };
}
