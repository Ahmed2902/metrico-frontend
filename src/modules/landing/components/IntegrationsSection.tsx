import Image from "next/image";
import Link from "next/link";

const integrations = [
  { name: "Shopify", icon: "shopify", beta: false },
  { name: "Meta Ads", icon: "meta", beta: false },
  { name: "TikTok Ads", icon: "tiktok", beta: false },
  { name: "Google Ads (Beta)", icon: "google-ads", beta: false },
  { name: "Bosta", icon: null, beta: true },
  { name: "Paymob", icon: null, beta: true },
  { name: "Kashier", icon: null, beta: true },
] as const;

export function IntegrationsSection() {
  return (
    <section id="integrations" className="lp-strip" aria-label="Supported integrations" data-track-view="integrations_view">
      <div className="lp-container">
        <p className="lp-strip-label" data-reveal>Connects to the tools your store already runs on.</p>
        <ul className="lp-strip-logos" data-reveal>
          {integrations.map(({ name, icon, beta }) => (
            <li key={name}>
              {icon ? <Image src={`/brand/providers/${icon}.svg`} alt="" width={20} height={20} /> : null}
              <span>{name}</span>
              {beta ? <em className="lp-beta">Beta</em> : null}
            </li>
          ))}
        </ul>
        <Link className="lp-textlink" href="/integrations">Explore integrations <span aria-hidden="true">→</span></Link>
        <p className="lp-strip-note">Read-only reporting from your ad accounts. Purchases sent to TikTok and Meta. Bosta, Paymob and Kashier are in Beta and shown as reported, Unverified until you check them against your own statements.</p>
      </div>
    </section>
  );
}
