import type { Metadata } from "next";
import Link from "next/link";
import { ProviderLogos } from "@/modules/landing/components/IntegrationsSection";
import { IconTile, type LandingIconName } from "@/modules/landing/components/LandingIcons";
import { TrackedLink } from "@/modules/landing/components/TrackedLink";
import { STRIDE_PRICING } from "@/shared/config/pricing";
import { calculate } from "../profit-calculator";
import { absoluteUrl, buildPublicMetadata, safeJsonLd } from "../seo";
import { SiteShell } from "./SiteShell";

/* The Arabic landing page, written for merchants in Egypt who sell with cash on delivery. It says only what the app does today:
   Meta is by invitation, and the app's own screens are in English. The example is worked out by the calculator and labelled as an example. */

const TITLE = "Metrico: اعرف ربحك الحقيقي مع الدفع عند الاستلام";
const DESCRIPTION = "Metrico تطبيق لمتاجر Shopify يحسب ربحك بعد تكلفة المنتجات والشحن والتحصيل والشحنات المرفوضة والإعلانات، ويعرض لك أين تذهب أموالك وماذا تراجع أولًا.";

export const arabicLandingMetadata: Metadata = { ...buildPublicMetadata({ title: TITLE, description: DESCRIPTION, path: "/ar", keywords: ["تطبيق شوبيفاي لحساب الأرباح", "الدفع عند الاستلام", "الشحنات المرفوضة", "تحليل إعلانات المتجر", "حساب أرباح شوبيفاي"] }), title: { absolute: TITLE } };

const egp = (n: number) => `${n < 0 ? "−" : ""}EGP ${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const outcome = calculate({ price: 600, productCost: 220, shippingCost: 65, shippingCharged: 50, paymentFee: 10, otherCost: 15, deliveryRate: 80, returnFee: 40, adCost: 150 });
const example = "result" in outcome ? outcome.result.per100 : null;
const EXAMPLE_ADS = 150 * 100;

const problems: { icon: LandingIconName; title: string; body: string }[] = [
  { icon: "layers", title: "المبيعات ليست أموالًا في يدك", body: "الطلب يُحسب في Shopify لحظة تسجيله، لكن المبلغ يصلك بعد التسليم والتحصيل، وبعد أن تخصم شركة الشحن مصاريفها." },
  { icon: "stock", title: "الشحنة المرفوضة تكلفك مرتين", body: "تدفع مصاريف الشحن ذهابًا وإيابًا دون أن تبيع شيئًا. إذا لم تحسبها على المنتج، يبدو لك رابحًا وهو يخسر." },
  { icon: "ads", title: "حساب الإعلانات لا يرى الرفض", body: "منصة الإعلانات تحسب الطلب الذي رفضه العميل عملية بيع. العائد الذي تراه أعلى من العائد الذي حصلت عليه." },
];

const features: { title: string; body: string }[] = [
  { title: "كشف أرباح واضح", body: "من المبيعات إلى صافي الربح، بندًا بندًا: تكلفة المنتجات والشحن والتحصيل والمرتجعات والإعلانات، مع مصدر كل رقم." },
  { title: "متابعة التسليم والمرتجعات", body: "بعد ربط حساب Bosta ترى الشحنات المُسلَّمة والمرتجعة، ونسبة المرتجع لكل منتج ولكل منطقة، والمبالغ التي لم تصلك بعد." },
  { title: "مراجعة فواتير الشحن", body: "أدخل الأسعار المتفق عليها مع شركة الشحن، ويعرض لك Metrico الشحنات التي حُسبت عليك بسعر أعلى." },
  { title: "قرارات الإعلانات", body: "إنفاق كل حملة ونتائجها وعائد التعادل الخاص بها، مع خطوة مقترحة. Metrico لا يغيّر حملاتك أبدًا، والقرار لك." },
  { title: "المخزون قبل أن ينفد", body: "كم يومًا يكفي مخزون كل منتج، وما الذي يجب أن تطلبه الآن، خاصة المنتجات التي تعلن عنها." },
  { title: "الرقم غير المعروف يبقى غير معروف", body: "إذا كانت تكلفة منتج ناقصة، يقول لك Metrico إنها ناقصة ويطلبها منك، ولا يعرض صفرًا أو تخمينًا." },
];

const steps = [
  ["ثبّت التطبيق", "من متجر تطبيقات Shopify. الاشتراك والفاتورة عن طريق Shopify."],
  ["أضف تكاليفك", "تكلفة المنتجات ومصاريف الشحن ورسوم التحصيل. يستورد Metrico التكاليف المسجلة في Shopify."],
  ["اربط حساباتك", "إعلانات TikTok وBosta وPaymob وKashier. إعلانات Meta متاحة حاليًا بدعوة، وإعلانات جوجل عن طريق \u2066Google Ads\u2069."],
  ["راجع ما يستحق الانتباه", "قائمة مرتبة بما يؤثر على ربحك أكثر، وسبب كل اقتراح."],
] as const;

const plans = [
  { name: "Essentials", price: STRIDE_PRICING.essentials, items: ["كشف الأرباح والتكاليف والمخزون", "الإنفاق والعائد والقرارات على مستوى الحملات", "رحلة الزائر داخل المتجر", "أهم 10 توصيات", "3 مستخدمين"] },
  { name: "Pro", price: STRIDE_PRICING.pro, items: ["كل ما في Essentials", "نتائج كل إعلان وكل تصميم", "ربط الإعلانات بالمنتجات", "أهم 50 توصية", "10 مستخدمين"] },
];

export const ARABIC_FAQ = [
  ["هل واجهة التطبيق بالعربية؟", "واجهة التطبيق بالإنجليزية حاليًا. هذه الصفحة وحاسبة الربح متاحتان بالعربية."],
  ["هل أحتاج إلى ربط شركة شحن؟", "لا. يعمل Metrico بدون شركة شحن، ويوضح لك حينها أن التسليم مفترض وليس مؤكدًا. نتائج التسليم والمرتجعات تحتاج إلى ربط حساب Bosta."],
  ["هل يغيّر Metrico إعلاناتي أو متجري؟", "لا يغيّر حملاتك الإعلانية. يقرأ البيانات ويقترح، والتنفيذ بيدك."],
  ["كيف أدفع الاشتراك؟", `عن طريق Shopify وبالدولار الأمريكي. تحصل المتاجر المؤهلة على تجربة مجانية ${STRIDE_PRICING.trialDays} يومًا يؤكدها Shopify.`],
  ["هل يرى Metrico بيانات عملائي؟", "التقارير تعرض أرقامًا مجمّعة. يمكنك معرفة ما نجمعه وكيف نستخدمه في صفحة الخصوصية."],
] as const;

export function ArabicLanding() {
  const schema = { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: "ar", url: absoluteUrl("/ar"), mainEntity: ARABIC_FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
  return (
    <SiteShell lang="ar" other={{ label: "English", href: "/" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      <div className="lp-container mp-body mp-landing">
        <section className="mp-hero">
          <div className="mp-head">
            <p className="lp-eyebrow">لمتاجر Shopify التي تبيع بالدفع عند الاستلام</p>
            <h1>المبيعات كثيرة. فأين الربح؟</h1>
            <p className="lp-intro">يحسب Metrico ما يتبقى لك فعلًا بعد تكلفة المنتجات والشحن والتحصيل والشحنات المرفوضة والإعلانات، ثم يخبرك بما يجب أن تراجعه أولًا.</p>
            <div className="mp-actions">
              <TrackedLink className="lp-btn lp-btn-primary" href="/install" event="hero_install_click" properties={{ origin: "arabic_hero" }}>ثبّت التطبيق من Shopify</TrackedLink>
              <Link className="lp-textlink" href="/ar/profit-calculator">جرّب حاسبة الربح مجانًا</Link>
            </div>
            <p className="mp-note">تجربة مجانية {STRIDE_PRICING.trialDays} يومًا للمتاجر المؤهلة.</p>
          </div>
          {example ? (
            <figure className="mp-card mp-example" data-testid="arabic-example">
              <figcaption><strong>100 طلب، منهم 20 مرفوضًا</strong><span className="lp-pill lp-pill-sample">مثال توضيحي</span></figcaption>
              <table className="mp-table">
                <caption className="lp-sr">مثال توضيحي لما يتبقى من 100 طلب</caption>
                <tbody>
                  {([["المبيعات في Shopify", example.placed * 600], ["طلبات مرفوضة لم يُدفع ثمنها", -example.refused * 600], ["الشحن الذي دفعه العملاء", example.shippingCharged], ["تكلفة المنتجات", -example.productCost], ["الشحن والتحصيل والتغليف", -(example.shippingCost + example.paymentFees + example.otherCosts)], ["شحن المرتجعات", -example.returnLoss], ["الإعلانات", -EXAMPLE_ADS]] as const).map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td><bdi dir="ltr">{egp(v)}</bdi></td></tr>)}
                  <tr data-total="true"><th scope="row">الربح الفعلي</th><td><bdi dir="ltr">{egp(example.contribution - EXAMPLE_ADS)}</bdi></td></tr>
                </tbody>
              </table>
            </figure>
          ) : null}
        </section>

        <section aria-labelledby="ar-problems"><h2 id="ar-problems">لماذا لا يكفي رقم المبيعات؟</h2>
          <div className="mp-grid3">{problems.map((p) => <article className="mp-card" key={p.title}><IconTile name={p.icon} /><h3>{p.title}</h3><p>{p.body}</p></article>)}</div>
        </section>

        <section id="features" aria-labelledby="ar-features"><h2 id="ar-features">ما الذي يعرضه لك Metrico؟</h2>
          <div className="mp-grid3">{features.map((f) => <article className="mp-card" key={f.title}><h3>{f.title}</h3><p>{f.body}</p></article>)}</div>
        </section>

        <section id="how" aria-labelledby="ar-how"><h2 id="ar-how">كيف تبدأ؟</h2>
          <ol className="mp-steps">{steps.map(([t, b], i) => <li key={t}><span aria-hidden="true">{i + 1}</span><div><h3>{t}</h3><p>{b}</p></div></li>)}</ol>
          <div className="mp-logos" dir="ltr"><ProviderLogos /></div>
        </section>

        <section id="pricing" aria-labelledby="ar-pricing"><h2 id="ar-pricing">الأسعار</h2>
          <div className="mp-plans">{plans.map((p) => (
            <article className="mp-card" key={p.name}>
              <h3 lang="en">{p.name}</h3>
              <p className="mp-price"><bdi dir="ltr">{p.price}</bdi> <span>كل 30 يومًا</span></p>
              <ul>{p.items.map((i) => <li key={i}>{i}</li>)}</ul>
              <TrackedLink className="lp-btn lp-btn-primary" href="/install" event="pricing_cta_click" properties={{ plan: p.name.toLowerCase(), origin: "arabic" }}>ثبّت التطبيق</TrackedLink>
            </article>
          ))}</div>
        </section>

        <section id="faq" aria-labelledby="ar-faq"><h2 id="ar-faq">أسئلة شائعة</h2>
          <div className="lp-faq-list mp-faq">{ARABIC_FAQ.map(([q, a]) => <details key={q}><summary><span>{q}</span><span className="lp-faq-plus" aria-hidden="true" /></summary><p>{a}</p></details>)}</div>
        </section>
      </div>
    </SiteShell>
  );
}
