import Link from "next/link";
import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";

const footerGroups = [
  { label: "Product", links: [["Product", "/#product"], ["MCP", "/#mcp"], ["Demo", "/#demo"], ["Pricing", "/#pricing"], ["FAQ", "/#faq"]] },
  { label: "Free tools", links: [["Profit per order calculator", "/profit-calculator"], ["Break-even ROAS calculator", "/break-even-roas-calculator"], ["Cost of refused parcels calculator", "/refused-parcel-cost-calculator"], ["Reorder point calculator", "/reorder-point-calculator"], ["Why ad ROAS doesn't match Shopify", "/roas-vs-shopify-sales"], ["Real profit on cash on delivery orders", "/cash-on-delivery-profit"]] },
  { label: "Trust", links: [["Security & data", "/security"], ["Data processing", "/data-processing"], ["Subprocessors", "/subprocessors"], ["Data deletion", "/data-deletion"], ["Responsible disclosure", "/responsible-disclosure"], ["Accessibility", "/accessibility"]] },
  { label: "Legal", links: [["Contact", "/contact"], ["Privacy", "/privacy"], ["Terms", "/terms"], ["Cookies", "/cookies"], ["Refund policy", "/refund-policy"]] },
] as const;

/* The public site's footer: one closing call to action, then the links. Shared by every public page; the home page asks for the light one. */
export function LandingFooter({ light = false }: { light?: boolean }) {
  return (
    <footer id="cta" className="lp-footer">
      <div className="lp-container">
        <div className="lp-cta" data-reveal>
          <h2>Know what to do next.</h2>
          <p>Install Metrico from Shopify and see your profit, stock and campaigns in one place.</p>
          <TrackedLink className="lp-btn lp-btn-primary" href="/install" event="footer_install_click" properties={{ origin: "footer" }}>Install on Shopify</TrackedLink>
        </div>
        <div className="lp-footer-grid">
          <div className="lp-footer-intro"><Brand href="/" tone={light ? "dark" : "light"} /><Link className="lp-footer-lang" href="/ar" lang="ar" hrefLang="ar">العربية</Link></div>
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
