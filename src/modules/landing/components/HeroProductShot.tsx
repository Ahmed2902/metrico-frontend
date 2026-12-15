import { SAMPLE_LABEL, SAMPLE_STAGES, SAMPLE_STATEMENT, sampleMoney } from "../landing-sample-data";

const ROWS = ["net", "cogs", "ads", "shipping", "fees", "contribution"].map((id) => SAMPLE_STATEMENT.find((r) => r.id === id)!);

/* A drawn Money statement with sample numbers beside the "where the money is" stages, cropped and faded into the page. It is not a screenshot of a store. */
export function HeroProductShot() {
  return (
    <div id="product" className="lp-shot-wrap" data-track-view="product_walkthrough_view" data-reveal>
      <figure className="lp-shot" aria-label="Metrico Money statement and where the money is, shown with sample data">
        <div className="lp-shot-cols">
          <div className="lp-shot-pane">
            <div className="lp-shot-tabs" aria-hidden="true"><span data-on>statement</span><span>by stage</span><span>ads</span></div>
            <table className="lp-statement">
              <caption>{"// Money statement · last 30 days · "}{SAMPLE_LABEL}</caption>
              <thead className="lp-sr"><tr><th scope="col">Line</th><th scope="col">Amount</th><th scope="col">Source</th></tr></thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.id} data-kind={row.kind}>
                    <th scope="row">{row.label}</th>
                    <td className="lp-num">{sampleMoney(row.amount)}</td>
                    <td className="lp-statement-source">{"// "}{row.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="lp-statement-note">{"// A missing cost shows as Unknown, never 0"}</p>
          </div>
          <div className="lp-shot-pane">
            <div className="lp-shot-head"><span>Where the money is</span><span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span></div>
            <ul className="lp-stages">
              {SAMPLE_STAGES.map((stage) => (
                <li className="lp-stage" key={stage.id} data-muted={stage.muted || undefined}>
                  <span>{stage.label}{stage.beta ? <em className="lp-beta">Beta</em> : null}</span>
                  <strong>{stage.value}</strong>
                  <small>{stage.note}</small>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </figure>
    </div>
  );
}
