import Image from "next/image";
import { launchFeatures } from "@/shared/config/features";
const integrations = [
  { name: "Shopify", icon: "shopify" }, { name: "Meta Ads", icon: "meta" },
  { name: "TikTok Ads", icon: "tiktok" },
  ...(launchFeatures.googleAds ? [{ name: "Google Ads", icon: "google-ads" }] : []),
] as const;
export function IntegrationsSection() {
  return (
    <section id="integrations" className="metrico-integration-strip" aria-label="Supported integrations" data-track-view="integrations_view">
      <div className="metrico-integration-logos">
        {integrations.map(({ name, icon }) => (
          <div className="metrico-integration-logo" key={name}>
            <Image src={`/brand/providers/${icon}.svg`} alt="" width={32} height={32} />
            <span>{name}</span>
          </div>
        ))}
        <div className="metrico-integration-logo">
          <Image className="metrico-pixel-mark" src="/brand/symbol.svg" alt="" width={32} height={32} />
          <span>Metrico Pixel</span>
        </div>
      </div>
    </section>
  );
}
