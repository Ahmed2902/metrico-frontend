import Link from "next/link";
import { Brand } from "@/modules/shell/components/Brand";
import { TrackedLink } from "./TrackedLink";
const footerGroups = [
  {
    label: "Product",
    links: [
      ["Features", "/features"],
      ["Use cases", "/use-cases"],
      ["Integrations", "/integrations"],
      ["Pricing", "/pricing"],
    ],
  },
  {
    label: "Resources",
    links: [
      ["Documentation", "/docs"],
      ["FAQ", "/faq"],
      ["Contact", "/contact"],
    ],
  },
  {
    label: "Trust",
    links: [
      ["Security & data", "/security"],
      ["Data processing", "/data-processing"],
      ["Subprocessors", "/subprocessors"],
      ["Data deletion", "/data-deletion"],
      ["Responsible disclosure", "/responsible-disclosure"],
      ["Accessibility", "/accessibility"],
    ],
  },
  {
    label: "Company & legal",
    links: [
      ["About", "/about"],
      ["Contact", "/contact"],
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
      ["Cookies", "/cookies"],
      ["Refund policy", "/refund-policy"],
    ],
  },
] as const;
export function LandingFooter() {
  return (
    <footer id="cta" className="metrico-public-footer">
      <div className="metrico-public-container">
        <div className="metrico-footer-grid">
          <div className="metrico-footer-intro">
            <Brand href="/" />
            <p>
              Understand changing sales, product availability and refunds. Find
              what deserves attention, with evidence from Shopify.
            </p>
            <TrackedLink
              className="metrico-footer-install"
              href="/install"
              event="footer_install_click"
              properties={{ origin: "footer" }}
            >
              Install on Shopify <span aria-hidden="true">↗</span>
            </TrackedLink>
          </div>
          {footerGroups.map((group) => (
            <nav aria-label={`Footer ${group.label}`} key={group.label}>
              <h2>{group.label}</h2>
              {group.links.map(([label, href]) => (
                <Link href={href} key={href}>
                  {label}
                </Link>
              ))}
            </nav>
          ))}
        </div>
        <div className="metrico-footer-wordmark" aria-hidden="true">
          metrico
        </div>
        <div className="metrico-footer-bottom">
          <span>© 2026 Metrico</span>
          <span>Your evidence. Your next move.</span>
        </div>
      </div>
    </footer>
  );
}
