/* eslint-disable @next/next/no-img-element */

export function ProductThumbnail({ src, title }: { src?: string | null; title: string }) {
  return (
    <span className="product-thumbnail" aria-hidden="true" title={title}>
      {src ? (
        <img src={src} alt="" loading="lazy" decoding="async" />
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
