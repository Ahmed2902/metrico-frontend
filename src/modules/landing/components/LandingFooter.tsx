import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";

const footerGroups = [
  {
    label: "Product",
    links: [
      ["How it works", "#how-it-works"],
      ["Product", "#product"],
      ["Use cases", "#use-cases"],
      ["Pricing", "#pricing"],
      ["FAQ", "#faq"],
    ],
  },
  {
    label: "Account",
    links: [
      ["Start free", "/signup"],
      ["Merchant sign in", "/login"],
    ],
  },
  {
    label: "Company",
    links: [
      ["Security & data", "/security"],
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
      ["Contact", "/contact"],
    ],
  },
] as const;

export function LandingFooter() {
  return (
    <footer id="cta" className="landing-footer">
      <div className="container-landing landing-footer-cta">
        <p className="landing-kicker"><i /> Put inventory behind every budget decision</p>
        <h2>Know earlier.<br /><span>Invest better.</span></h2>
        <p>Start with Shopify operating truth. Add Meta and TikTok paid-demand intelligence, campaign context, and creative performance as those provider layers are enabled.</p>
        <div className="landing-actions">
          <TrackedLink className="landing-button landing-button-light" href="/signup" event="footer_install_click" properties={{ origin: "footer" }}>
            Start free <span aria-hidden="true">↗</span>
          </TrackedLink>
          <a className="landing-text-link" href="/login">Merchant sign in <span aria-hidden="true">→</span></a>
        </div>
      </div>

      <div className="container-landing landing-footer-links">
        <div className="landing-footer-brand">
          <Brand href="#top" />
          <p>Inventory-aware growth intelligence for Shopify, Meta, and TikTok.</p>
        </div>
        {footerGroups.map((group) => (
          <div className="landing-footer-group" key={group.label}>
            <strong>{group.label}</strong>
            {group.links.map(([label, href]) => <a href={href} key={href}>{label}</a>)}
          </div>
        ))}
      </div>

      <div className="container-landing landing-footer-bottom">
        <span>© 2026 Northstar</span>
        <span>Provider-driven intelligence stays clearly marked until each sync, mapping, forecast, and recommendation layer is live.</span>
      </div>
    </footer>
  );
}
