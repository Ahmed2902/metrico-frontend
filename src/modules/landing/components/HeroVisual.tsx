import { SAMPLE_LABEL, SAMPLE_STATEMENT, sampleMoney } from "../landing-sample-data";

const ROWS = ["net", "cogs", "ads", "contribution"].map((id) => SAMPLE_STATEMENT.find((r) => r.id === id)!);

/* The hero's right side: a calm dark panel with a very slow glow and grid behind a small Money statement. Sample numbers; the glow stops for reduced motion. */
export function HeroVisual() {
  return (
    <div className="lp-hero-visual" data-reveal>
      <div className="lp-hero-glow" aria-hidden="true" />
      <figure className="lp-mini" aria-label="Money statement, shown with sample data">
        <div className="lp-mini-head"><span>Money · last 30 days</span><span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span></div>
        <table className="lp-mini-statement">
          <caption className="lp-sr">Money statement, sample data</caption>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.id} data-kind={row.kind}>
                <th scope="row">{row.label}</th>
                <td>{sampleMoney(row.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="lp-mini-note"><span className="lp-dot" data-tone="green" aria-hidden="true" />A missing cost shows as Unknown, never 0</p>
      </figure>
    </div>
  );
}
