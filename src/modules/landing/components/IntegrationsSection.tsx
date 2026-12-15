import Image from "next/image";

const integrations = [
  { name: "Shopify", icon: "shopify" },
  { name: "Meta Ads", icon: "meta" },
  { name: "TikTok Ads", icon: "tiktok" },
  { name: "Google Ads (Beta)", icon: "google-ads" },
  { name: "Bosta", icon: null },
  { name: "Paymob", icon: null },
  { name: "Kashier", icon: null },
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
        <p className="lp-strip-note">Read-only reporting from your ad accounts. Purchases sent to TikTok and Meta. Amounts from Bosta, Paymob and Kashier are shown as reported, Unverified until you check them against your own statements.</p>
      </div>
    </section>
  );
}
