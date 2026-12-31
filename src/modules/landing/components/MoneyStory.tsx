import { MONEY_STORY, SAMPLE_LABEL, storyKept, storyShare } from "../landing-sample-data";

const amount = (n: number) => n.toLocaleString("en-US");

/** One month of one store in real amounts: what was sold, what each cost took, what was kept, and only then the share. */
export function MoneyStory() {
  const share = storyShare();
  return (
    <section id="product" className="hp-money" aria-labelledby="money-title" data-track-view="product_understanding_view">
      <div className="lp-container">
        <h2 id="money-title" data-reveal>Follow the money.</h2>
        <figure aria-label="One month of a store, shown with sample data">
          <dl className="hp-story">
            <div className="hp-story-big" data-reveal>
              <dt>You sold</dt>
              <dd><span>{MONEY_STORY.currency}</span> {amount(MONEY_STORY.sold)}</dd>
            </div>
            {MONEY_STORY.costs.map((cost) => (
              <div className="hp-story-cost" data-cost={cost.id} data-reveal key={cost.id}>
                <dt>{cost.label}</dt>
                <dd>−{amount(cost.amount)}</dd>
              </div>
            ))}
            <div className="hp-story-big hp-story-kept" data-reveal>
              <dt>You kept</dt>
              <dd><span>{MONEY_STORY.currency}</span> {amount(storyKept())}</dd>
            </div>
          </dl>
          <div className="hp-share" data-reveal>
            <p>That’s <strong>{share}%</strong> of what you sold.</p>
            <div className="hp-share-bar" aria-hidden="true"><i style={{ inlineSize: `${share}%` }} /></div>
          </div>
          <figcaption className="hp-note">{SAMPLE_LABEL}, one month</figcaption>
        </figure>
        <p className="hp-lead" data-reveal>Every cost is its own line, and every line names its source. If a cost is missing, it says Unknown. Never zero.</p>
      </div>
    </section>
  );
}
