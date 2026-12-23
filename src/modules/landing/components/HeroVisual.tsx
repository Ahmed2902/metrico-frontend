import { SAMPLE_LABEL, SAMPLE_STATEMENT, sampleMoney } from "../landing-sample-data";

const row = (id: string) => SAMPLE_STATEMENT.find((r) => r.id === id)!;
const NET = row("net");
/* What is taken out of net revenue, then what is left. Together they add up to net revenue, so each width is its true share. */
const PARTS = ["cogs", "ads", "shipping", "fees", "contribution"].map(row);

/* Metrico's idea as one picture: a bar of net revenue, each cost cut out of it, and the green part that is left.
   Plain elements and one short colour change; it stands still for reduced motion. Sample numbers. */
export function HeroVisual() {
  return (
    <figure className="lp-hero-visual" aria-label="Where net revenue goes, shown with sample data" data-reveal>
      <div className="lp-split-head">
        <p><span>{NET.label}, last 30 days</span> <strong>{sampleMoney(NET.amount)}</strong></p>
        <span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span>
      </div>
      <div className="lp-split-bar" aria-hidden="true">
        {PARTS.map((part, index) => <i key={part.id} data-part={part.id} style={{ flexGrow: Math.abs(part.amount) / NET.amount, animationDelay: `${600 + index * 220}ms` }} />)}
      </div>
      <dl className="lp-split-key">
        {PARTS.map((part) => (
          <div key={part.id} data-part={part.id}>
            <dt>{part.label}</dt>
            <dd>{sampleMoney(part.amount)}</dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}
