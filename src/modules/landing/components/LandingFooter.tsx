import Link from "next/link";
import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";
const footerGroups = [
  { label: "Product", links: [["Features", "/features"], ["Use cases", "/use-cases"], ["Integrations", "/integrations"], ["Pricing", "/pricing"]] },
  { label: "Resources", links: [["Guides", "/guides"], ["Documentation", "/docs"], ["Glossary", "/glossary"], ["Tools", "/tools"], ["Compare", "/compare"], ["FAQ", "/faq"], ["Changelog", "/changelog"]] },
  { label: "Trust", links: [["Security & data", "/security"], ["Data processing", "/data-processing"], ["Subprocessors", "/subprocessors"], ["Data deletion", "/data-deletion"], ["Responsible disclosure", "/responsible-disclosure"], ["Accessibility", "/accessibility"]] },
  { label: "Company & legal", links: [["About", "/about"], ["Contact", "/contact"], ["Privacy", "/privacy"], ["Terms", "/terms"], ["Cookies", "/cookies"], ["Refund policy", "/refund-policy"]] },
] as const;
export function LandingFooter({ tone = "light" }: { tone?: "light" | "dark" } = {}) {
  if (tone === "dark") {
    return (
      <footer id="cta" className="lp-footer">
        <div className="lp-container">
          <div className="lp-cta" data-reveal>
            <h2>Know what to do next.</h2>
            <p>Install Metrico from Shopify and see your profit, stock and campaigns in one place.</p>
            <TrackedLink className="lp-btn lp-btn-primary" href="/install" event="footer_install_click" properties={{ origin: "footer" }}>Install on Shopify</TrackedLink>
          </div>
          <div className="lp-footer-grid">
            <div className="lp-footer-intro"><Brand href="/" tone="light" /></div>
            {footerGroups.map((group) => (
              <nav aria-label={`Footer ${group.label}`} key={group.label}>
                <h2>{group.label}</h2>
                {group.links.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}
              </nav>
            ))}
          </div>
          <div className="lp-footer-bottom"><span>© 2026 Metrico</span><span>Your evidence. Your next move.</span></div>
        </div>
      </footer>
    );
  }
  return (
    <footer id="cta" className="metrico-public-footer">
      <div className="metrico-public-container">
        <div className="metrico-footer-grid">
          <div className="metrico-footer-intro">
            <Brand href="/" />
            <p>Understand your campaigns, products and customer journeys. Find what deserves attention, with your Shopify store in view.</p>
            <TrackedLink className="metrico-footer-install" href="/install" event="footer_install_click" properties={{ origin: "footer" }}>Install on Shopify <span aria-hidden="true">↗</span></TrackedLink>
          </div>
          {footerGroups.map((group) => (
            <nav aria-label={`Footer ${group.label}`} key={group.label}>
              <h2>{group.label}</h2>
              {group.links.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}
            </nav>
          ))}
        </div>
        <div className="metrico-footer-wordmark" aria-hidden="true">metrico</div>
        <div className="metrico-footer-bottom"><span>© 2026 Metrico</span><span>Your evidence. Your next move.</span></div>
      </div>
    </footer>
  );
}
