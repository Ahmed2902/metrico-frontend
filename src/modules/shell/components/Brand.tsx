import Link from "next/link";

export function Brand({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link className={`product-brand${compact ? " product-brand-compact" : ""}`} href={href} aria-label="Stride">
      <span className="brand-symbol" aria-hidden="true">
        <svg viewBox="0 0 36 36" width="24" height="24" role="presentation">
          <path d="M4 7h18l9 8-5 5-8-7H4z" fill="#0F3D36" />
          <path d="M32 16H14l-10 9 5 5 9-8h14z" fill="#0F3D36" />
        </svg>
      </span>
      <span style={{ letterSpacing: ".16em" }}>STRIDE</span>
    </Link>
  );
}
