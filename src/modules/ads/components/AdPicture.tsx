"use client";

import { useState, type ReactNode } from "react";
import { useDemoPhoto } from "@/shared/design-system/product-media";

/** An ad's artwork from the platform. An address that no longer works, or none, gives `fallback`. The demo's ads have no artwork, so they show the product they are for (`names`). */
export function AdPicture({ src, names, alt, className, fallback }: { src: string | null | undefined; names: (string | null | undefined)[]; alt: string; className?: string; fallback: ReactNode }) {
  const demo = useDemoPhoto(...names), [broken, setBroken] = useState<string | null>(null);
  const url = [src, demo].find((u) => u && u !== broken);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img className={className} src={url} alt={alt} loading="lazy" onError={() => setBroken(url)} /> : <>{fallback}</>;
}
