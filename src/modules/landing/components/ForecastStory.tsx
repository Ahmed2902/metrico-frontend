export function ForecastStory() {
  return (
    <section className="section forecast-section">
      <div className="container-wide forecast-layout">
        <div className="forecast-copy">
          <p className="eyebrow">Watch the decision change</p>
          <h2>Demand moves faster than a weekly inventory report.</h2>
          <p>
            The useful signal is not just how much stock you have. It is how quickly paid demand is changing the time you have left.
          </p>

          <div className="forecast-story-list">
            <article>
              <span>01</span>
              <div><strong>Campaign improves</strong><p>ROAS rises and paid demand accelerates.</p></div>
              <em>4.2× ROAS</em>
            </article>
            <article>
              <span>02</span>
              <div><strong>Velocity jumps</strong><p>The same SKU starts selling much faster.</p></div>
              <em>14.2 / day</em>
            </article>
            <article>
              <span>03</span>
              <div><strong>Coverage collapses</strong><p>Inventory that looked healthy becomes a near-term risk.</p></div>
              <em>3 days left</em>
            </article>
            <article className="story-decision">
              <span>04</span>
              <div><strong>Decision updates</strong><p>The recommendation changes before the shelf is empty.</p></div>
              <em>PAUSE</em>
            </article>
          </div>
        </div>

        <div className="forecast-console" aria-label="Inventory and demand forecast example">
          <div className="console-head">
            <div>
              <small>CLASSIC HOODIE / BLACK / XL</small>
              <strong>Demand vs. inventory</strong>
            </div>
            <span>14 DAY FORECAST</span>
          </div>

          <div className="console-metrics">
            <div><small>ON HAND</small><strong>37</strong><span>units</span></div>
            <div><small>VELOCITY</small><strong>14.2</strong><span>/ day</span></div>
            <div><small>AD SPEND</small><strong>1,240</strong><span>EGP / day</span></div>
            <div><small>ROAS</small><strong>4.2×</strong><span>strong</span></div>
          </div>

          <div className="forecast-chart-shell">
            <div className="chart-axis-label axis-top">100%</div>
            <div className="chart-axis-label axis-mid">50%</div>
            <div className="chart-axis-label axis-bottom">0%</div>
            <div className="forecast-gridlines" aria-hidden="true" />
            <svg viewBox="0 0 800 390" role="img" aria-label="Demand rises while inventory falls toward zero">
              <path className="forecast-area-stock" d="M36 86 C160 92 250 126 350 166 C470 216 565 274 760 348 L760 370 L36 370 Z" />
              <path className="forecast-stock-line" d="M36 86 C160 92 250 126 350 166 C470 216 565 274 760 348" />
              <path className="forecast-demand-line" d="M36 304 C150 286 244 257 340 218 C452 173 567 126 760 70" />
              <line className="forecast-risk-line" x1="635" y1="34" x2="635" y2="370" />
              <circle className="risk-node" cx="635" cy="302" r="6" />
            </svg>
            <div className="line-tag demand-tag"><i /> paid demand</div>
            <div className="line-tag stock-tag"><i /> inventory</div>
            <div className="risk-callout"><small>PROJECTED STOCKOUT</small><strong>3 days</strong><span>Aug 24</span></div>
          </div>

          <div className="console-decision-row">
            <div>
              <small>SYSTEM RECOMMENDATION</small>
              <strong>Pause this product&apos;s paid demand.</strong>
            </div>
            <span className="decision-pill pause-pill">PAUSE</span>
          </div>
        </div>
      </div>
    </section>
  );
}
