"use client";

import { useEffect } from "react";
import { trackLandingEvent, type LandingEventName } from "../analytics";

export function LandingAnalytics() {
  useEffect(() => {
    trackLandingEvent("landing_view");

    const seen = new WeakSet<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.45 || seen.has(entry.target)) continue;
          const name = entry.target.getAttribute("data-track-view") as LandingEventName | null;
          if (!name) continue;
          seen.add(entry.target);
          trackLandingEvent(name);
        }
      },
      { threshold: [0.45] },
    );

    document.querySelectorAll<HTMLElement>("[data-track-view]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return null;
}
