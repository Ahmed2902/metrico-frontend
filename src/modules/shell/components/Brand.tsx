import Link from "next/link";
import Image from "next/image";
import blackLogoMark from "../../../../brandimages/black and white/black logo no background.png";
import whiteLogoMark from "../../../../brandimages/black and white/white logo no background.png";

export function Brand({
  href = "/",
  compact = false,
  tone = "dark",
}: {
  href?: string;
  compact?: boolean;
  tone?: "dark" | "light";
}) {
  const logoMark = tone === "light" ? whiteLogoMark : blackLogoMark;

  return (
    <Link className={`product-brand${compact ? " product-brand-compact" : ""}`} href={href} aria-label="Stride">
      <span className="brand-symbol" aria-hidden="true">
        <Image src={logoMark} alt="" width={24} height={24} priority />
      </span>
      <span style={{ letterSpacing: ".16em" }}>STRIDE</span>
    </Link>
  );
}
