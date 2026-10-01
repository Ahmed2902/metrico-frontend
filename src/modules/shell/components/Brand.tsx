import Link from "next/link";
import Image from "next/image";
import blackLogo from "../../../../brandimages/rebranded/15_logo-horizontal_black-transparent.png";

export function Brand({
  href = "/",
  compact = false,
  tone = "dark",
}: {
  href?: string;
  compact?: boolean;
  tone?: "dark" | "light";
}) {
  return (
    <Link className={`product-brand${compact ? " product-brand-compact" : ""}`} href={href} aria-label="Stride">
      <Image
        className="brand-lockup"
        src={blackLogo}
        alt="Stride"
        width={compact ? 118 : 132}
        height={compact ? 39 : 44}
        priority
        style={{ filter: tone === "light" ? "invert(1)" : "none" }}
      />
    </Link>
  );
}
