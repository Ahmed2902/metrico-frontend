import Image from "next/image";
import { SAMPLE_LABEL } from "../landing-sample-data";
import { INTEGRATIONS } from "./IntegrationsSection";

/** A close-up of one card of the app, captured by `npm run capture:demo`. */
function Shot({ id, alt, width, height }: { id: string; alt: string; width: number; height: number }) {
  return (
    <figure className="hp-shot" data-narrow={width < 1000 || undefined} aria-label={`${alt}, shown with sample data`}>
      <img src={`/demo/card-${id}.webp`} alt={alt} width={width} height={height} loading="lazy" decoding="async" />
    </figure>
  );
}

/** What Metrico does, one idea to a tile. */
export function Highlights() {
  return (
    <section id="outcomes" className="hp-highlights" aria-labelledby="highlights-title">
      <div className="lp-container">
        <header data-reveal>
          <h2 id="highlights-title">Get the highlights.</h2>
          <p className="hp-note">Pictures of the app with {SAMPLE_LABEL.toLowerCase()}</p>
        </header>
        <div className="hp-tiles">
          <article className="hp-tile hp-tile-dark" data-span="4" data-reveal>
            <h3>Every ad account. One honest answer.</h3>
            <p>Meta, TikTok and Google Ads side by side, against the orders Shopify really has. Metrico never changes your campaigns.</p>
            <Shot id="ads" alt="Ad spend and return by day" width={1400} height={1058} />
          </article>
          <article className="hp-tile" data-span="2" data-reveal>
            <h3>Delivered. Or not.</h3>
            <p>See where every Bosta parcel ended up, and how much cash is still on the road.</p>
            <Shot id="delivery" alt="Where shipped orders end up" width={690} height={756} />
          </article>
          <article id="integrations" className="hp-tile" data-span="2" data-track-view="integrations_view" data-reveal>
            <h3>Works with what you use.</h3>
            <p>Read-only reporting from your ad accounts. Purchases sent to TikTok and Meta.</p>
            <ul className="hp-apps">
              {INTEGRATIONS.map(({ name, icon }) => <li key={name}><span><Image src={`/brand/providers/${icon}.svg`} alt="" width={30} height={30} /></span>{name}</li>)}
            </ul>
          </article>
          <article className="hp-tile" data-span="4" data-reveal>
            <h3>Profit, day by day.</h3>
            <p>Good days, bad days, and what to do about them.</p>
            <Shot id="profit" alt="Net profit by day, against the period before" width={1400} height={1297} />
          </article>
          <article className="hp-tile hp-tile-dark" data-span="3" data-reveal>
            <h3>Know what to do next.</h3>
            <p>One clear thing to do first, with the reason and the money behind it.</p>
            <Shot id="next" alt="The first thing to do: pause a campaign that spent money and got no orders" width={716} height={492} />
          </article>
          <article className="hp-tile" data-span="3" data-reveal>
            <h3>Your best sellers, by real sales.</h3>
            <p>And a warning before they run out.</p>
            <Shot id="products" alt="Top products by sales" width={756} height={760} />
          </article>
        </div>
      </div>
    </section>
  );
}
