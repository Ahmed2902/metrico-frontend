import Image from "next/image";

const integrations = [
  { name: "Shopify", icon: "shopify" },
  { name: "Meta Ads", icon: "meta" },
  { name: "TikTok Ads", icon: "tiktok" },
  { name: "Google Ads (Beta)", icon: "google-ads" },
] as const;

export function IntegrationsSection() {
  return (
    <section id="integrations" className="lp-strip" aria-label="Supported integrations" data-track-view="integrations_view">
      <div className="lp-container">
        <p className="lp-strip-label">Works with</p>
        <ul className="lp-strip-logos">
          {integrations.map(({ name, icon }) => (
            <li key={name}>
              <Image src={`/brand/providers/${icon}.svg`} alt="" width={22} height={22} />
              <span>{name}</span>
            </li>
          ))}
        </ul>
        <p className="lp-strip-note">Read-only reporting from your ad accounts. Purchases sent to TikTok and Meta.</p>
      </div>
    </section>
  );
}
