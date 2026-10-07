import Link from "next/link";

export function ValueProps() {
  return (
    <section id="outcomes" className="metrico-outcomes" data-track-view="value_props_view" aria-labelledby="outcomes-title">
      <div className="metrico-public-container">
        <header className="metrico-outcomes-heading">
          <p>From the first click to your next decision</p>
          <h2 id="outcomes-title">Better signals for your ads.<br /><span>A clearer picture for you.</span></h2>
          <p>Track the shopping journey, see what’s left after costs and ads, and find the products that need your attention.</p>
        </header>
        <div className="metrico-feature-grid">
          <article className="metrico-feature metrico-feature-signals">
            <p className="metrico-feature-label">01 / Server-side tracking</p>
            <h3>Give your ad platforms more of the picture.</h3>
            <p>Send consented shopping events from your store through Meta Conversions API and TikTok Events API. Deliver Shopify purchases to Google Ads, with permitted customer matching when enabled.</p>
            <div className="metrico-signal-preview" aria-label="Supported server-side events">
              <div className="metrico-signal-preview-header"><span>Shopping journey</span><span>Meta + TikTok</span></div>
              <ol><li>Product viewed</li><li>Added to cart</li><li>Checkout started</li><li>Purchased</li></ol>
              <p>Google Ads receives purchases.</p>
            </div>
            <Link href="/product/server-side-conversions">Explore server-side tracking <span aria-hidden="true">↗</span></Link>
          </article>
          <article className="metrico-feature metrico-feature-profit">
            <p className="metrico-feature-label">02 / Products &amp; profitability</p>
            <h3>Your ad spend looks good. Your store tells another story.</h3>
            <p>Compare ad reporting with Shopify sales, refunds and available product costs. See what’s left after ad spend before putting more money behind a product.</p>
            <div className="metrico-profit-preview">
              <p>Illustrative product · complete cost data</p>
              <dl><div><dt>Meta ROAS</dt><dd>4.2×</dd></div><div><dt>After costs &amp; ads</dt><dd>−$240</dd></div></dl>
              <span>Review spend on this product</span>
            </div>
            <Link href="/product/product-ad-intelligence">Connect products and ads <span aria-hidden="true">↗</span></Link>
          </article>
          <article className="metrico-feature metrico-feature-compact">
            <p className="metrico-feature-label">03 / Inventory &amp; ad spend</p>
            <h3>Your best-selling product is running out.</h3>
            <p>See stock cover beside product demand and the ads promoting it. Review availability before increasing your budget.</p>
            <div className="metrico-feature-note"><strong>4 days of stock</strong><span>Illustrative stock cover</span></div>
            <Link href="/product/inventory-ad-intelligence">Understand stock pressure <span aria-hidden="true">↗</span></Link>
          </article>
          <article className="metrico-feature metrico-feature-compact">
            <p className="metrico-feature-label">04 / Storefront &amp; conversion</p>
            <h3>People arrive. Where do they leave?</h3>
            <p>Follow product views, carts and checkout in your observed storefront funnel. Find the step worth investigating before sending more traffic.</p>
            <div className="metrico-feature-note"><strong>Checkout → Purchase</strong><span>Explore the drop-off</span></div>
            <Link href="/product/stride-pixel">Explore the customer journey <span aria-hidden="true">↗</span></Link>
          </article>
        </div>
        <p className="metrico-feature-footnote">You choose what to share. Advertising delivery depends on customer consent, connected destinations and channel permissions.</p>
      </div>
    </section>
  );
}
