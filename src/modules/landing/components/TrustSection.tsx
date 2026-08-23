import { TrackedLink } from "./TrackedLink";

const principles = [
  ["Read-only by default", "Northstar does not silently change ad budgets. Merchant control stays explicit."],
  ["Explain every recommendation", "Show the store, advertising, mapping, forecast, and confidence evidence behind the action."],
  ["Respect uncertainty", "Weak mappings or immature campaign data lower confidence instead of producing fake certainty."],
  ["Keep provider truths separate", "Shopify commerce truth and ad-platform attribution remain distinct inputs rather than being silently merged."],
  ["Guard the action layer", "Any future autonomous write path must sit behind deterministic limits, audit history, merchant policy, and an emergency stop."],
  ["Disconnect anytime", "Provider access and data-handling controls remain visible and documented."],
] as const;

export function TrustSection() {
  return (
    <section id="trust" className="nl-trust" data-track-view="trust_view">
      <div className="container-landing nl-trust-grid">
        <div className="nl-trust-copy">
          <p className="landing-kicker landing-kicker-green"><i /> Trust is part of the product</p>
          <h2>Your data informs the recommendation.<br /><span>You control the action.</span></h2>
          <p>Northstar should earn trust by being explicit about evidence, confidence, provider boundaries, and what it will not do on a merchant&apos;s behalf.</p>
          <div className="trust-actions">
            <TrackedLink href="/signup" className="landing-button landing-button-dark" event="integration_cta_click" properties={{ origin: "trust" }}>
              Connect your store <span aria-hidden="true">↗</span>
            </TrackedLink>
            <a href="/security" className="landing-text-link landing-text-link-dark">Security & data <span aria-hidden="true">→</span></a>
          </div>
        </div>
        <div className="nl-trust-principles">
          {principles.map(([title, copy], index) => (
            <article key={title}><span>0{index + 1}</span><div><strong>{title}</strong><p>{copy}</p></div></article>
          ))}
        </div>
      </div>
    </section>
  );
}
