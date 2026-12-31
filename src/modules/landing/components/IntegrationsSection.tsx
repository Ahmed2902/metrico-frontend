import Image from "next/image";

export const INTEGRATIONS = [
  { name: "Shopify", icon: "shopify" },
  { name: "Meta Ads", icon: "meta" },
  { name: "TikTok Ads", icon: "tiktok" },
  { name: "Google Ads", icon: "google-ads" },
  { name: "Bosta", icon: "bosta" },
  { name: "Paymob", icon: "paymob" },
  { name: "Kashier", icon: "kashier" },
] as const;

/** The supported tools, each with its mark, as a strip. Used on the Arabic page. */
export function ProviderLogos() {
  return (
    <ul className="lp-strip-logos" data-reveal>
      {INTEGRATIONS.map(({ name, icon }) => <li key={name}><Image src={`/brand/providers/${icon}.svg`} alt="" width={22} height={22} /><span>{name}</span></li>)}
    </ul>
  );
}
