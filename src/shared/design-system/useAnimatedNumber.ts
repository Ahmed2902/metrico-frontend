"use client";

import { useEffect, useRef, useState } from "react";

/** A number that glides to its new value when it changes (not when it first appears). Shows the exact value when it settles, and at once when motion is reduced. */
export function useAnimatedNumber(target: number, ms = 450): number {
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; current.current = target; return; }
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !Number.isFinite(target) || !Number.isFinite(current.current) || target === current.current) { current.current = target; setShown(target); return; }
    const from = current.current;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      const value = k >= 1 ? target : from + (target - from) * (1 - Math.pow(1 - k, 3));
      current.current = value;
      setShown(value);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
}
