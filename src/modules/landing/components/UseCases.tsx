const useCases = [
  ["01", "Scale a winner without buying a stockout", "A campaign is efficient and demand is rising. Northstar checks whether the promoted product has enough runway before recommending more spend."],
  ["02", "Move budget toward the safer opportunity", "One product is constrained while another mapped product has healthy coverage and credible paid performance. Reallocate instead of simply cutting total spend."],
  ["03", "Separate creative fatigue from product risk", "A creative can be losing attention while its product remains healthy — or performing brilliantly while inventory is the real constraint."],
  ["04", "Protect the replenishment window", "When incoming stock is close, reduce paid pressure just enough to bridge the gap instead of pausing a good campaign for longer than necessary."],
  ["05", "Avoid overreacting during learning", "Immature ad-platform signal should not trigger aggressive changes from a few lucky or unlucky conversions. Northstar keeps signal maturity in the decision."],
  ["06", "Know when not to decide yet", "If mapping, attribution, history, or optimization evidence is weak, collect more data or run a smaller test instead of manufacturing confidence."],
] as const;

export function UseCases() {
  return (
    <section id="use-cases" className="nl-use-cases" data-track-view="use_cases_view">
      <div className="container-landing">
        <header className="nl-section-head">
          <p className="landing-kicker landing-kicker-green"><i /> Use cases</p>
          <h2>Built for the decisions that fall between<br /><span>Ads Manager and the warehouse.</span></h2>
          <p>The value is not another metric. It is knowing how acquisition, creative performance, and store constraints change the decision together.</p>
        </header>
        <div className="nl-use-case-grid">
          {useCases.map(([index, title, copy]) => (
            <article key={title}><span>{index}</span><strong>{title}</strong><p>{copy}</p></article>
          ))}
        </div>
        <div className="nl-category-strip" aria-label="Example Shopify categories">
          <span>Fashion</span><span>Beauty</span><span>Footwear</span><span>Supplements</span><span>Accessories</span><span>Home</span>
        </div>
      </div>
    </section>
  );
}
