import Image from "next/image";

const integrations = [
  { name: "Shopify", icon: "shopify" },
  { name: "Meta Ads", icon: "meta" },
  { name: "TikTok Ads", icon: "tiktok" },
  { name: "Google Ads", icon: "google-ads" },
  { name: "Bosta", icon: "bosta" },
  { name: "Paymob", icon: "paymob" },
  { name: "Kashier", icon: "kashier" },
] as const;

/** The supported tools, each with its mark. Also used on the Arabic page. */
export function ProviderLogos() {
  return (
    <ul className="lp-strip-logos" data-reveal>
      {integrations.map(({ name, icon }) => <li key={name}><Image src={`/brand/providers/${icon}.svg`} alt="" width={22} height={22} /><span>{name}</span></li>)}
    </ul>
  );
}

export function IntegrationsSection() {
  return (
    <section id="integrations" className="lp-strip" aria-label="Supported integrations" data-track-view="integrations_view">
      <div className="lp-container">
        <p className="lp-strip-label" data-reveal>Connects to the tools your store already runs on.</p>
        <ProviderLogos />
        <p className="lp-strip-note">Read-only reporting from your ad accounts. Purchases sent to TikTok and Meta. Bosta, Paymob and Kashier amounts are shown as they report them.</p>
      </div>
    </section>
  );
}
