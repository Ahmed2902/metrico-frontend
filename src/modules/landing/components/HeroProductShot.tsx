import { SAMPLE_LABEL, SAMPLE_STATEMENT, sampleMoney } from "../landing-sample-data";

const SIDEBAR = ["Home", "Money", "Stock", "Ads", "Tracking", "Orders"] as const;
const GROSS = SAMPLE_STATEMENT[0]!.amount;

/* A drawn copy of the Money statement, with sample numbers, cropped and faded into the page. It is not a screenshot of a store. */
export function HeroProductShot() {
  const net = SAMPLE_STATEMENT.find((r) => r.id === "net")!;
  const contribution = SAMPLE_STATEMENT.find((r) => r.id === "contribution")!;
  const ads = SAMPLE_STATEMENT.find((r) => r.id === "ads")!;
  return (
    <div id="product" className="lp-shot-wrap" data-track-view="product_walkthrough_view" data-reveal>
      <div className="lp-shot-glow" aria-hidden="true" />
      <figure className="lp-shot" aria-label="Metrico Money statement, shown with sample data">
        <div className="lp-shot-bar">
          <span className="lp-shot-title">Money</span>
          <span className="lp-shot-range">Last 30 days</span>
          <span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span>
        </div>
        <div className="lp-shot-body">
          <nav className="lp-shot-side" aria-hidden="true">
            {SIDEBAR.map((item) => <span key={item} data-active={item === "Money" || undefined}>{item}</span>)}
          </nav>
          <div className="lp-shot-main">
            <div className="lp-kpis">
              <div><span>Net revenue</span><strong>{sampleMoney(net.amount)}</strong></div>
              <div><span>Ad spend</span><strong>{sampleMoney(Math.abs(ads.amount))}</strong></div>
              <div><span>Contribution after ads</span><strong>{sampleMoney(contribution.amount)}</strong></div>
            </div>
            <table className="lp-statement">
              <caption className="lp-sr">Money statement, sample data</caption>
              <thead><tr><th scope="col">Line</th><th scope="col" className="lp-statement-bar-col"><span className="lp-sr">Size</span></th><th scope="col" className="lp-num">Amount</th><th scope="col" className="lp-statement-source">Source</th></tr></thead>
              <tbody>
                {SAMPLE_STATEMENT.map((row) => (
                  <tr key={row.id} data-kind={row.kind}>
                    <th scope="row">{row.label}</th>
                    <td className="lp-statement-bar-col" aria-hidden="true"><i style={{ width: `${Math.max(2, (Math.abs(row.amount) / GROSS) * 100)}%` }} /></td>
                    <td className="lp-num">{sampleMoney(row.amount)}</td>
                    <td className="lp-statement-source">{row.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </figure>
    </div>
  );
}
