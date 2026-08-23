import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";

const footerGroups = [
  {
    label: "Product",
    links: [
      ["What Northstar understands", "#product"],
      ["How it works", "#how-it-works"],
      ["Use cases", "#use-cases"],
      ["Pricing", "#pricing"],
      ["FAQ", "#faq"],
    ],
  },
  {
    label: "Data",
    links: [
      ["Integrations", "#integrations"],
      ["Trust & control", "#trust"],
      ["Security & data", "/security"],
    ],
  },
  {
    label: "Company",
    links: [
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
      ["Contact", "/contact"],
      ["Merchant sign in", "/login"],
    ],
  },
] as const;

export function LandingFooter() {
  return (
    <footer id="cta" className="landing-footer nl-footer">
      <div className="container-landing landing-footer-cta">
        <p className="landing-kicker"><i /> Make the next budget decision with the whole business in view</p>
        <h2>Know what is working.<br /><span>Know what deserves more.</span></h2>
        <p>Connect Shopify first, bring paid acquisition into the same operating picture, and make campaign, creative, and inventory decisions with context instead of isolated dashboards.</p>
        <div className="landing-actions">
          <TrackedLink className="landing-button landing-button-light" href="/signup" event="footer_install_click" properties={{ origin: "footer" }}>
            Connect your store <span aria-hidden="true">↗</span>
          </TrackedLink>
          <a className="landing-text-link" href="/login">Merchant sign in <span aria-hidden="true">→</span></a>
        </div>
      </div>

      <div className="container-landing landing-footer-links">
        <div className="landing-footer-brand">
          <Brand href="#top" />
          <p>Commerce intelligence for paid growth.</p>
          <small>Shopify · Meta Ads · TikTok Ads</small>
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
        <span>Read-only recommendations by default · Provider status stays explicit.</span>
      </div>
    </footer>
  );
}
