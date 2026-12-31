"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { useDemoPhoto } from "@/shared/design-system/product-media";

export function ProductThumbnail({ src: given, title }: { src?: string | null; title: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const demo = useDemoPhoto(title), src = given || demo;
  return (
    <span className="product-thumbnail" aria-hidden="true" title={title}>
      {src && src !== failedSrc ? (
        <img src={src} alt="" width={42} height={42} loading="lazy" decoding="async" onError={() => setFailedSrc(src)} />
      ) : (
        <svg viewBox="0 0 24 24" role="presentation" focusable="false">
          <path d="M5.5 4.75h13a1.75 1.75 0 0 1 1.75 1.75v11a1.75 1.75 0 0 1-1.75 1.75h-13a1.75 1.75 0 0 1-1.75-1.75v-11A1.75 1.75 0 0 1 5.5 4.75Z" />
          <path d="m6.75 16 3.1-3.15 2.2 2.15 2.95-3.4 2.25 2.4" />
          <circle cx="9" cy="9" r="1.2" />
        </svg>
      )}
    </span>
  );
}
