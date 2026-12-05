import { useId, type ReactNode } from "react";

/* Product pictures for the demo store. Real stores pass `src` (the Shopify image URL); demo products draw a
   flat illustration so a product is never shown as plain text. Used everywhere a product appears (AHM UI polish). */

type Art = { bg: [string, string]; draw: () => ReactNode };

const W = "#ffffff";
const shirt = (fill: string, trim: string, extra?: ReactNode) => (
  <>
    <path d="M40 26 L52 22 Q60 31 68 22 L80 26 L98 44 L88 54 L82 49 L82 98 L38 98 L38 49 L32 54 L22 44 Z" fill={fill} />
    <path d="M52 22 Q60 34 68 22" fill="none" stroke={trim} strokeWidth="3" strokeLinecap="round" />
    {extra}
  </>
);

const ART: Record<string, Art> = {
  "p-linen-shirt": { bg: ["#e6edf8", "#d0dcf0"], draw: () => shirt("#fbfaf5", "#b9b29c", <>
    <line x1="60" y1="34" x2="60" y2="98" stroke="#d9d3c0" strokeWidth="1.5" />
    {[44, 58, 72, 86].map((y) => <circle key={y} cx="60" cy={y} r="1.8" fill="#b9b29c" />)}
  </>) },
  "p-cotton-tee": { bg: ["#e3f5ec", "#c9ead9"], draw: () => (
    <>
      <path d="M42 26 Q60 40 78 26 L98 40 L90 54 L82 50 L82 98 L38 98 L38 50 L30 54 L22 40 Z" fill="#2f8f6b" />
      <path d="M45 27 Q60 40 75 27" fill="none" stroke="#216e51" strokeWidth="3.5" strokeLinecap="round" />
    </>
  ) },
  "p-denim-jacket": { bg: ["#dde6f5", "#c3d2ec"], draw: () => shirt("#3d5f94", "#2a4572", <>
    <line x1="60" y1="30" x2="60" y2="98" stroke="#2a4572" strokeWidth="2" />
    <rect x="43" y="62" width="13" height="14" rx="2" fill="none" stroke="#2a4572" strokeWidth="1.8" />
    <rect x="64" y="62" width="13" height="14" rx="2" fill="none" stroke="#2a4572" strokeWidth="1.8" />
    <path d="M40 90 H80" stroke="#2a4572" strokeWidth="1.5" strokeDasharray="3 3" />
  </>) },
  "p-canvas-tote": { bg: ["#f6efe0", "#ecdfc5"], draw: () => (
    <>
      <path d="M44 48 Q44 20 60 20 Q76 20 76 48" fill="none" stroke="#a88b5b" strokeWidth="5" strokeLinecap="round" />
      <path d="M28 46 H92 L97 100 H23 Z" fill="#efe3c8" stroke="#cdb98f" strokeWidth="1.5" />
      <rect x="28" y="66" width="66" height="9" fill="#3d62c9" opacity=".85" />
    </>
  ) },
  "p-wool-scarf": { bg: ["#fbe4ea", "#f6cbd6"], draw: () => (
    <>
      <path d="M26 26 Q60 16 94 26 L96 44 Q60 36 24 44 Z" fill="#d9486f" />
      <path d="M62 40 L86 42 L90 96 L66 96 Z" fill="#e8607f" />
      {[0, 1, 2].map((i) => <rect key={i} x="64" y={52 + i * 14} width="24" height="5" fill="#fbe4ea" opacity=".85" />)}
      {[68, 74, 80, 86].map((x) => <line key={x} x1={x} y1="96" x2={x - 1} y2="104" stroke="#d9486f" strokeWidth="2" strokeLinecap="round" />)}
    </>
  ) },
  "p-silk-scarf": { bg: ["#ece6fa", "#d9cff3"], draw: () => (
    <>
      <path d="M60 16 L102 60 L60 104 L18 60 Z" fill="#7c5ed6" />
      <path d="M60 30 L88 60 L60 90 L32 60 Z" fill="none" stroke="#e6defa" strokeWidth="2" />
      <circle cx="60" cy="60" r="8" fill="#e6defa" />
      {[[60, 24], [96, 60], [60, 96], [24, 60]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.5" fill="#e6defa" />)}
    </>
  ) },
  "p-leather-belt": { bg: ["#f3e6d6", "#e6cfb2"], draw: () => (
    <>
      <rect x="14" y="48" width="92" height="24" rx="5" fill="#8a5a33" />
      <rect x="14" y="52" width="92" height="2" fill="#a97648" />
      {[24, 34, 44, 54].map((x) => <circle key={x} cx={x} cy="60" r="2.4" fill="#5e3b1e" />)}
      <rect x="76" y="40" width="26" height="40" rx="5" fill="none" stroke="#d6a93c" strokeWidth="5" />
      <line x1="76" y1="60" x2="96" y2="60" stroke="#d6a93c" strokeWidth="3" strokeLinecap="round" />
    </>
  ) },
  "p-sun-hat": { bg: ["#fdf1cf", "#f9e4a0"], draw: () => (
    <>
      <ellipse cx="60" cy="68" rx="48" ry="13" fill="#e3b341" />
      <path d="M34 68 Q34 30 60 30 Q86 30 86 68 Z" fill="#f0c860" />
      <rect x="35" y="56" width="50" height="8" fill="#c0392b" opacity=".85" />
    </>
  ) },
  "p-sneakers": { bg: ["#e4ecf7", "#cbdaee"], draw: () => (
    <>
      <path d="M16 80 L19 54 Q34 52 46 44 L57 54 Q74 56 92 66 Q106 71 106 82 L106 88 H16 Z" fill="#fbfbfd" stroke="#b8c4d8" strokeWidth="1.5" />
      <path d="M16 80 L106 82 L106 88 H16 Z" fill="#e8523d" />
      <rect x="16" y="86" width="90" height="8" rx="4" fill="#2a2f3a" />
      {[0, 1, 2].map((i) => <line key={i} x1={50 + i * 7} y1={52 + i * 3} x2={58 + i * 7} y2={46 + i * 3} stroke="#7d8aa3" strokeWidth="2.2" strokeLinecap="round" />)}
    </>
  ) },
  "p-backpack": { bg: ["#e9efdd", "#d6e2bd"], draw: () => (
    <>
      <path d="M46 34 Q46 16 60 16 Q74 16 74 34" fill="none" stroke="#4d6b2f" strokeWidth="5" strokeLinecap="round" />
      <rect x="32" y="28" width="56" height="74" rx="18" fill="#6a8a3f" />
      <rect x="42" y="64" width="36" height="28" rx="8" fill="#4d6b2f" />
      <line x1="60" y1="64" x2="60" y2="92" stroke="#3a5122" strokeWidth="2" />
      <path d="M44 44 H76" stroke="#3a5122" strokeWidth="3" strokeLinecap="round" />
      <circle cx="60" cy="50" r="3" fill="#f2c94c" />
    </>
  ) },
  "p-socks": { bg: ["#fde6dc", "#f9cdb9"], draw: () => (
    <>
      <path d="M26 22 H48 V62 Q48 72 60 74 Q72 78 70 88 Q64 98 48 96 Q26 94 26 70 Z" fill="#ec7a5c" />
      <rect x="26" y="22" width="22" height="8" fill="#fbeee8" />
      <path d="M64 28 H86 V66 Q86 76 98 78 Q108 82 106 92 Q100 102 84 100 Q62 98 64 74 Z" fill="#3f7fc4" />
      <rect x="64" y="28" width="22" height="8" fill="#e6effa" />
    </>
  ) },
  "p-wallet": { bg: ["#e6e9ef", "#cfd5df"], draw: () => (
    <>
      <rect x="40" y="28" width="46" height="30" rx="4" fill="#f2c94c" transform="rotate(-8 60 44)" />
      <rect x="18" y="42" width="84" height="52" rx="9" fill="#3a4457" />
      <path d="M18 56 H102" stroke="#2a3342" strokeWidth="2" />
      <rect x="76" y="62" width="26" height="18" rx="5" fill="#2a3342" />
      <circle cx="87" cy="71" r="3" fill="#f2c94c" />
    </>
  ) },
};

const FALLBACK: Art = { bg: ["#eceef0", "#dde1e5"], draw: () => (
  <>
    <path d="M60 22 L98 40 V82 L60 100 L22 82 V40 Z" fill="#9aa4b2" />
    <path d="M60 22 L98 40 L60 58 L22 40 Z" fill="#b9c1cc" />
    <path d="M60 58 V100" stroke="#7f8a99" strokeWidth="2" />
  </>
) };

export type ProductImageSize = "xs" | "sm" | "md" | "lg" | "xl" | "fill";

/** One product picture. Pass `src` for a real Shopify image; demo products draw their illustration. */
export function ProductImage({ productId, title, src, size = "md", rounded = true }: { productId?: string | null; title: string; src?: string | null; size?: ProductImageSize; rounded?: boolean }) {
  const id = useId().replace(/:/g, "");
  const cls = `mx-pimg mx-pimg-${size}${rounded ? "" : " mx-pimg-square"}`;
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={cls} src={src} alt={title} loading="lazy" />;
  }
  const art = (productId && ART[productId]) || FALLBACK;
  return (
    <svg className={cls} viewBox="0 0 120 120" role="img" aria-label={title} data-product-image={productId ?? "none"}>
      <defs>
        <linearGradient id={`pg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={art.bg[0]} />
          <stop offset="1" stopColor={art.bg[1]} />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#pg-${id})`} />
      <ellipse cx="60" cy="106" rx="30" ry="4" fill="#000" opacity=".07" />
      {art.draw()}
    </svg>
  );
}

/** Product image next to its name (and an optional second line), for table rows and lists. */
export function ProductCell({ productId, title, sub, size = "sm", src }: { productId?: string | null; title: string; sub?: ReactNode; size?: ProductImageSize; src?: string | null }) {
  return (
    <span className="mx-pcell">
      <ProductImage productId={productId} title={title} size={size} src={src} />
      <span className="mx-pcell-text">
        <span className="mx-pcell-title">{title}</span>
        {sub ? <span className="mx-pcell-sub">{sub}</span> : null}
      </span>
    </span>
  );
}

export { W as PRODUCT_ART_WHITE };

const DEMO_TITLES: Record<string, string> = {
  "Linen shirt": "p-linen-shirt", "Canvas tote": "p-canvas-tote", "Wool scarf": "p-wool-scarf", "Denim jacket": "p-denim-jacket",
  "Leather belt": "p-leather-belt", "Cotton tee": "p-cotton-tee", "Sun hat": "p-sun-hat", "Everyday sneakers": "p-sneakers",
  "Silk scarf": "p-silk-scarf", "Daily backpack": "p-backpack", "Sock set": "p-socks", "Card wallet": "p-wallet",
};
/** For rows that only carry a product title (grouped tables). Real stores should pass the product id or image URL instead. */
export const demoProductIdFromTitle = (title: string) => DEMO_TITLES[title] ?? null;
