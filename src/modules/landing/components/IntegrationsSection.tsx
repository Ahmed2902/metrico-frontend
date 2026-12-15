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

export function IntegrationsSection() {
  return (
    <section id="integrations" className="lp-strip" aria-label="Supported integrations" data-track-view="integrations_view">
      <div className="lp-container">
        <p className="lp-strip-label" data-reveal>Connects to the tools your store already runs on.</p>
        <ul className="lp-strip-logos" data-reveal>
          {integrations.map(({ name, icon }) => (
            <li key={name}>
              {icon ? <Image src={`/brand/providers/${icon}.svg`} alt="" width={20} height={20} /> : null}
              <span>{name}</span>
            </li>
          ))}
        </ul>
        <p className="lp-strip-note">Read-only reporting from your ad accounts. Purchases sent to TikTok and Meta. Bosta, Paymob and Kashier amounts are shown as they report them.</p>
      </div>
    </section>
  );
}
