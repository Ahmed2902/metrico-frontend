import { SAMPLE_LABEL } from "../landing-sample-data";

const PHONES = [
  { id: "delivery", alt: "Delivery outcomes on a phone" },
  { id: "home", alt: "The Home screen on a phone" },
  { id: "ads", alt: "The Ads screen on a phone" },
] as const;

/** The app on a phone: three real screens. On a small screen only the middle one is shown. */
export function PocketSection() {
  return (
    <section className="hp-pocket" aria-labelledby="pocket-title">
      <div className="lp-container">
        <header data-reveal>
          <h2 id="pocket-title">Your store, in your pocket.</h2>
          <p className="hp-lead">The whole app works on your phone. Nothing left out.</p>
          <p className="hp-note">{SAMPLE_LABEL}</p>
        </header>
        <div className="hp-phones" data-reveal>
          {PHONES.map((p) => (
            <figure key={p.id} aria-label={`${p.alt}, shown with sample data`}>
              <img src={`/demo/${p.id}-mobile.webp`} alt={p.alt} width={780} height={1688} loading="lazy" decoding="async" />
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
