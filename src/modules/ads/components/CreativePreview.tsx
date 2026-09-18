"use client";

import { useEffect, useMemo, useState } from "react";

type CreativePreviewProps = {
  thumbnailUrl?: string | null;
  imageUrl?: string | null;
  alt: string;
  className?: string;
};

export function CreativePreview({ thumbnailUrl, imageUrl, alt, className = "" }: CreativePreviewProps) {
  const candidates = useMemo(
    () => [...new Set([thumbnailUrl, imageUrl].filter((value): value is string => Boolean(value)))],
    [thumbnailUrl, imageUrl],
  );
  const candidateKey = candidates.join("\u0000");
  const [candidateIndex, setCandidateIndex] = useState(0);

  useEffect(() => {
    setCandidateIndex(0);
  }, [candidateKey]);

  const source = candidates[candidateIndex] ?? null;

  if (!source) {
    return (
      <div className={`v1-creative-preview v1-creative-preview-empty ${className}`.trim()} role="img" aria-label={`${alt}: preview unavailable`}>
        <span>Preview unavailable</span>
        <small>Sync Meta to refresh provider media.</small>
      </div>
    );
  }

  return (
    <div className={`v1-creative-preview ${className}`.trim()}>
      {/* Provider preview URLs may expire. Try Meta's alternate stored image before falling back. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={source}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setCandidateIndex((current) => current + 1)}
      />
    </div>
  );
}
