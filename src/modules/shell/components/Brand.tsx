import Link from "next/link";
import Image from "next/image";
import logoMark from "../../../../brandimages/logo no background.png";

export function Brand({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link className={`product-brand${compact ? " product-brand-compact" : ""}`} href={href} aria-label="Stride">
      <span className="brand-symbol" aria-hidden="true">
        <Image src={logoMark} alt="" width={24} height={24} priority />
      </span>
      <span style={{ letterSpacing: ".16em" }}>STRIDE</span>
    </Link>
  );
}
