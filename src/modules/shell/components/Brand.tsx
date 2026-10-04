import Link from "next/link";
import Image from "next/image";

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
    <Link className={`product-brand${compact ? " product-brand-compact" : ""}`} href={href} aria-label="Metrico">
      <Image
        className="brand-lockup"
        src={tone === "light" ? "/brand/wordmark-reverse.svg" : "/brand/wordmark.svg"}
        alt="Metrico"
        width={compact ? 118 : 132}
        height={compact ? 28 : 31}
        priority
      />
    </Link>
  );
}
