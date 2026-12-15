import { SAMPLE_CAMPAIGNS, SAMPLE_LABEL, SAMPLE_STAGES, SAMPLE_STOCK, sampleMoney } from "../landing-sample-data";
import { TrackedLink } from "./TrackedLink";

/* A full-width app window with a sample dashboard inside, linking to the real interactive demo. Sample numbers throughout. */
export function DemoSection() {
  return (
    <section id="demo" className="lp-demo" aria-label="Live demo preview">
      <div className="lp-container">
        <figure className="lp-appwindow" aria-label="Metrico dashboard preview, shown with sample data" data-reveal>
          <div className="lp-appbar">
            <span className="lp-dots" aria-hidden="true"><i /><i /><i /></span>
            <span className="lp-apptitle">Metrico</span>
            <TrackedLink className="lp-btn lp-btn-solid lp-btn-sm" href="/demo" event="hero_demo_click" properties={{ origin: "demo_window" }}>View live demo</TrackedLink>
          </div>
          <div className="lp-appbody">
            <div className="lp-appcol">
              <h3>Where the money is <span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span></h3>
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
            <div className="lp-appcol">
              <h3>Ad decisions <span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span></h3>
              <table className="lp-mini-table">
                <caption className="lp-sr">Campaigns with spend, platform-reported ROAS and a suggestion, sample data</caption>
                <thead><tr><th scope="col">Campaign</th><th scope="col" className="lp-num">Spend</th><th scope="col" className="lp-num">ROAS<span className="lp-sr"> reported by the platform</span></th></tr></thead>
                <tbody>
                  {SAMPLE_CAMPAIGNS.map((c) => (
                    <tr key={c.name}>
                      <th scope="row"><span>{c.name}<small>{c.channelName}</small></span></th>
                      <td className="lp-num">{sampleMoney(c.spend)}</td>
                      <td className="lp-num">{c.roas}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="lp-panel-note">ROAS is what each platform reports. It is never added to your Shopify numbers.</p>
            </div>
            <div className="lp-appcol">
              <h3>Stock and cover <span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span></h3>
              <ul className="lp-rows">
                {SAMPLE_STOCK.map((p) => (
                  <li key={p.name}>
                    <span className="lp-row-name">{p.name}</span>
                    <span className="lp-row-meta">{p.onHand} on hand · {p.coverDays} days of cover</span>
                    <span className="lp-chip" data-tone={p.tone === "warn" ? "amber" : "green"}>{p.status}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}
