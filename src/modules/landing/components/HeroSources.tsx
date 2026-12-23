import Image from "next/image";

/* The seven sources, each sitting on its own light stream. x and y are percentages of the streams picture (scripts/render-landing-streams.mjs):
   if a stream moves there, its label moves here. Shown on wide screens only; the strip under the hero names the same sources on every screen. */
const SOURCES = [
  { name: "Meta Ads", icon: "meta", brings: "Ad spend", side: "out", x: 12.5, y: 25.5 },
  { name: "TikTok Ads", icon: "tiktok", brings: "Ad spend", side: "out", x: 9.5, y: 34.7 },
  { name: "Google Ads", icon: "google-ads", brings: "Ad spend", side: "out", x: 11.5, y: 48.2 },
  { name: "Shopify", icon: "shopify", brings: "Orders and refunds", side: "in", x: 87.5, y: 17.6 },
  { name: "Bosta", icon: "bosta", brings: "Cash on delivery", side: "in", x: 90, y: 26.3 },
  { name: "Paymob", icon: "paymob", brings: "Card payments", side: "in", x: 87.5, y: 39.0 },
  { name: "Kashier", icon: "kashier", brings: "Card payments", side: "in", x: 90.5, y: 48.4 },
] as const;

export function HeroSources() {
  return (
    <ul className="lp-sources" aria-label="Where the numbers come from">
      {SOURCES.map((source) => (
        <li key={source.name} data-side={source.side} style={{ left: `${source.x}%`, top: `${source.y}%` }}>
          <Image src={`/brand/providers/${source.icon}.svg`} alt="" width={20} height={20} />
          <span><strong>{source.name}</strong><small>{source.brings}</small></span>
        </li>
      ))}
    </ul>
  );
}
