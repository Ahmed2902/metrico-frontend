import Link from "next/link";

export function Brand({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link className={`product-brand${compact ? " product-brand-compact" : ""}`} href={href}>
      <span className="brand-symbol" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span>Northstar</span>
    </Link>
  );
}
