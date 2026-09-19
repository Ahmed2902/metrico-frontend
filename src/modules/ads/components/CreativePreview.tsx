"use client";

import { useEffect, useMemo, useState } from "react";

type CreativePreviewProps = {
  thumbnailUrl?: string | null;
  imageUrl?: string | null;
  providerId?: string | null;
  alt: string;
  className?: string;
};

export function CreativePreview({ thumbnailUrl, imageUrl, providerId, alt, className = "" }: CreativePreviewProps) {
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
  const fixture = providerId?.startsWith("stride_fixture_") ?? false;

  if (fixture) {
    return (
      <div className={`v1-creative-preview v1-creative-preview-empty ${className}`.trim()} role="img" aria-label={`${alt}: synthetic fixture creative`}>
        <strong className="text-sm">Synthetic Meta fixture</strong>
        <span className="mt-1 text-xs opacity-70">Delivery metrics are test data; no real provider image exists for this creative.</span>
      </div>
    );
  }

  if (!source) {
    return (
      <div className={`v1-creative-preview v1-creative-preview-empty ${className}`.trim()} role="img" aria-label={`${alt}: preview unavailable`}>
        <strong className="text-sm">Preview unavailable</strong>
        <span className="mt-1 text-xs opacity-70">Meta did not return reusable media for this creative. Sync Meta to refresh it.</span>
      </div>
    );
  }

  return (
    <div className={`v1-creative-preview ${className}`.trim()}>
      {/* Provider preview URLs may expire. Try Meta's alternate stored image before falling back. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={source} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setCandidateIndex((current) => current + 1)} />
    </div>
  );
}
