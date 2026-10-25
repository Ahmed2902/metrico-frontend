"use client";
import { useEffect, useState } from "react";

/** Keep SVG coordinates in CSS pixels, including after a sidebar or viewport resize. */
export function useElementWidth(initialWidth = 760) {
  const [element, ref] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(initialWidth);
  useEffect(() => {
    if (!element) return;
    const measure = () => {
      const next = element.getBoundingClientRect().width;
      if (next > 0) setWidth(Math.max(1, Math.round(next)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return { ref, width };
}
