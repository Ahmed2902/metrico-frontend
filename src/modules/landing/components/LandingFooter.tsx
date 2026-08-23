import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";

const footerGroups = [
  {
    label: "Product",
    links: [
      ["How it works", "#how-it-works"],
      ["Forecast", "#forecast"],
      ["Product", "#product"],
      ["Trust", "#trust"],
    ],
  },
  {
    label: "Account",
    links: [
      ["Start with Shopify", "/signup"],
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
        <p className="landing-kicker"><i /> One clearer move before the next budget change</p>
        <h2>Know earlier.<br /><span>Decide better.</span></h2>
        <p>Start with Shopify operating truth today. Add paid-demand intelligence when the Meta connection is ready.</p>
        <div className="landing-actions">
          <TrackedLink className="landing-button landing-button-light" href="/signup" event="footer_install_click" properties={{ origin: "footer" }}>
            Start with Shopify <span aria-hidden="true">↗</span>
          </TrackedLink>
          <a className="landing-text-link" href="/login">Merchant sign in <span aria-hidden="true">→</span></a>
        </div>
      </div>

      <div className="container-landing landing-footer-links">
        <div className="landing-footer-brand">
          <Brand href="#top" />
          <p>Commerce intelligence for inventory-aware growth.</p>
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
        <span>Shopify-first today · Meta intelligence clearly marked as preview until provider sync is live.</span>
      </div>
    </footer>
  );
}
