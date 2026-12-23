import type { CalculatorField } from "./profit-calculator";

export type Lang = "en" | "ar";
type Copy = {
  eyebrow: string; title: string; intro: string; example: string; currency: string; reset: string;
  groups: { title: string; fields: CalculatorField[] }[];
  fields: Record<CalculatorField, { label: string; hint: string }>;
  resultTitle: string; perPlaced: string; perPlacedHint: string; breakEven: string; breakEvenHint: string; platform: string; platformHint: string; perDelivered: string; perDeliveredHint: string;
  afterAds: string; afterAdsHint: string; none: string; noMargin: string; missing: string; notCounted: string; lossNote: (amount: string) => string;
  tableTitle: string; rows: Record<"placed" | "delivered" | "refused" | "sales" | "shippingCharged" | "productCost" | "shippingCost" | "paymentFees" | "otherCosts" | "returnLoss" | "contribution", string>;
  how: { title: string; items: { q: string; a: string }[] };
  cta: { title: string; body: string; button: string };
  private: string; other: { label: string; href: string };
};

export const COPY: Record<Lang, Copy> = {
  en: {
    eyebrow: "Free calculator",
    title: "What do you really make on an order?",
    intro: "Type in one product. See your profit per order after refused parcels, and the ROAS your ads must reach before they make money.",
    example: "These are example numbers. Replace them with yours.",
    currency: "Currency", reset: "Clear the example",
    groups: [
      { title: "The product", fields: ["price", "productCost"] },
      { title: "Delivery", fields: ["shippingCost", "shippingCharged", "deliveryRate", "returnFee"] },
      { title: "Fees and ads", fields: ["paymentFee", "otherCost", "adCost"] },
    ],
    fields: {
      price: { label: "Selling price", hint: "After any discount, without tax" },
      productCost: { label: "Product cost", hint: "What one unit costs you" },
      shippingCost: { label: "Courier fee", hint: "What you pay to send one order" },
      shippingCharged: { label: "Delivery paid by the customer", hint: "Leave empty if delivery is free" },
      deliveryRate: { label: "Orders delivered (%)", hint: "Out of 100 orders sent, how many are accepted and paid" },
      returnFee: { label: "Return fee", hint: "What the courier charges when a parcel is refused" },
      paymentFee: { label: "Cash on delivery or card fee", hint: "For one delivered order" },
      otherCost: { label: "Packaging and other costs", hint: "For one delivered order" },
      adCost: { label: "Ad cost for one order (optional)", hint: "Your ad spend divided by the orders it brought" },
    },
    resultTitle: "Your result",
    perPlaced: "Most you can pay in ads for one order", perPlacedHint: "Above this, the order loses money",
    breakEven: "Break-even ROAS", breakEvenHint: "On sales that are delivered and paid",
    platform: "ROAS your ad account must show", platformHint: "Ad platforms also count orders that are refused later",
    perDelivered: "Profit on a delivered order, before ads", perDeliveredHint: "With its share of the refused parcels",
    afterAds: "Profit on each order placed, after ads", afterAdsHint: "Delivered and refused orders together",
    none: "None", noMargin: "These costs leave no margin to pay for ads, so no ROAS makes this product profitable. Change the price, the costs or the delivery rate.",
    missing: "Fill in to see the result:", notCounted: "Empty, so not counted. Your real profit is lower:",
    lossNote: (a) => `Refused parcels cost you ${a} on every order that is delivered.`,
    tableTitle: "What happens to 100 orders",
    rows: { placed: "Orders placed", delivered: "Delivered and paid", refused: "Refused", sales: "Sales", shippingCharged: "Delivery paid by customers", productCost: "Product cost", shippingCost: "Courier fees", paymentFees: "Cash on delivery or card fees", otherCosts: "Packaging and other costs", returnLoss: "Lost on refused parcels", contribution: "Left to pay for ads and profit" },
    how: { title: "How it is worked out", items: [
      { q: "What is break-even ROAS?", a: "ROAS is sales divided by ad spend. Break-even ROAS is the point where the profit on those sales exactly pays for the ads. It is 1 divided by the share of each sale you keep after costs. If you keep 25% of a sale, you break even at a ROAS of 4." },
      { q: "Why are there two ROAS numbers?", a: "An ad platform counts an order when it is placed. With cash on delivery, some of those orders are refused and never paid. So the number in your ad account has to be higher than your real break-even." },
      { q: "What does a refused parcel cost?", a: "You pay the courier to send it and again to bring it back, and you sell nothing. The product returns to your stock, so its cost is not counted as lost. If it comes back damaged, your loss is bigger than shown here." },
      { q: "What is not included?", a: "Tax, salaries, rent and other monthly costs. The profit here is what each order leaves to pay for them." },
    ] },
    cta: { title: "Get this for every product, from your real orders.", body: "Metrico reads your Shopify orders, costs and ad spend, and works out the break-even for you. 14-day free trial for eligible stores.", button: "Install on Shopify" },
    private: "Your numbers stay in your browser. Nothing you type is sent to us.",
    other: { label: "العربية", href: "/ar/profit-calculator" },
  },
  ar: {
    eyebrow: "حاسبة مجانية",
    title: "كم تربح فعلًا من كل طلب؟",
    intro: "أدخل أرقام منتج واحد، واعرف ربحك من الطلب بعد حساب الشحنات المرفوضة، والعائد الذي يجب أن تحققه إعلاناتك قبل أن تبدأ في الربح.",
    example: "هذه أرقام للتوضيح فقط. اكتب أرقامك بدلًا منها.",
    currency: "العملة", reset: "امسح أرقام المثال",
    groups: [
      { title: "المنتج", fields: ["price", "productCost"] },
      { title: "الشحن", fields: ["shippingCost", "shippingCharged", "deliveryRate", "returnFee"] },
      { title: "الرسوم والإعلانات", fields: ["paymentFee", "otherCost", "adCost"] },
    ],
    fields: {
      price: { label: "سعر البيع", hint: "بعد الخصم وبدون ضريبة" },
      productCost: { label: "تكلفة المنتج", hint: "ما تدفعه أنت في القطعة الواحدة" },
      shippingCost: { label: "مصاريف شركة الشحن", hint: "ما تدفعه لإرسال طلب واحد" },
      shippingCharged: { label: "الشحن الذي يدفعه العميل", hint: "اتركه فارغًا إذا كان الشحن مجانيًا" },
      deliveryRate: { label: "نسبة التسليم (%)", hint: "من كل 100 طلب ترسله، كم طلبًا يستلمه العميل ويدفع ثمنه" },
      returnFee: { label: "مصاريف المرتجع", hint: "ما تدفعه لشركة الشحن عند رفض الشحنة" },
      paymentFee: { label: "رسوم التحصيل أو الدفع بالبطاقة", hint: "لكل طلب تم تسليمه" },
      otherCost: { label: "التغليف وتكاليف أخرى", hint: "لكل طلب تم تسليمه" },
      adCost: { label: "تكلفة الإعلان للطلب (اختياري)", hint: "إجمالي الإنفاق على الإعلانات مقسومًا على عدد الطلبات" },
    },
    resultTitle: "النتيجة",
    perPlaced: "أقصى ما يمكنك دفعه في الإعلان للطلب الواحد", perPlacedHint: "إذا دفعت أكثر من ذلك ستخسر في الطلب",
    breakEven: "عائد التعادل (ROAS)", breakEvenHint: "على المبيعات التي تم تسليمها ودفع ثمنها",
    platform: "العائد الذي يجب أن يظهر في حسابك الإعلاني", platformHint: "منصات الإعلانات تحسب أيضًا الطلبات التي يرفضها العميل لاحقًا",
    perDelivered: "ربح الطلب المُسلَّم قبل الإعلانات", perDeliveredHint: "بعد تحميله نصيبه من الشحنات المرفوضة",
    afterAds: "ربح كل طلب بعد الإعلانات", afterAdsHint: "الطلبات المُسلَّمة والمرفوضة معًا",
    none: "لا يوجد", noMargin: "هذه التكاليف لا تترك هامشًا يغطي الإعلانات، ولن يربح هذا المنتج مهما كان العائد. راجع السعر أو التكاليف أو نسبة التسليم.",
    missing: "أكمل هذه الخانات لترى النتيجة:", notCounted: "خانات فارغة لم تُحسب، وربحك الحقيقي أقل:",
    lossNote: (a) => `الشحنات المرفوضة تكلفك ${a} على كل طلب يتم تسليمه.`,
    tableTitle: "ماذا يحدث لكل 100 طلب",
    rows: { placed: "عدد الطلبات", delivered: "طلبات تم تسليمها ودفع ثمنها", refused: "طلبات مرفوضة", sales: "المبيعات", shippingCharged: "الشحن الذي دفعه العملاء", productCost: "تكلفة المنتجات", shippingCost: "مصاريف الشحن", paymentFees: "رسوم التحصيل أو البطاقة", otherCosts: "التغليف وتكاليف أخرى", returnLoss: "خسارة الشحنات المرفوضة", contribution: "المتبقي للإعلانات والربح" },
    how: { title: "كيف نحسب هذه الأرقام", items: [
      { q: "ما هو عائد التعادل؟", a: "العائد على الإنفاق الإعلاني (ROAS) هو المبيعات مقسومة على ما أنفقته على الإعلانات. وعائد التعادل هو النقطة التي يغطي فيها ربح المبيعات تكلفة الإعلانات بالضبط. إذا كان يتبقى لك 25% من كل عملية بيع بعد التكاليف، فأنت تتعادل عند عائد 4." },
      { q: "لماذا يوجد رقمان للعائد؟", a: "منصة الإعلانات تحسب الطلب لحظة تسجيله. ومع الدفع عند الاستلام يُرفض بعض هذه الطلبات ولا يُدفع ثمنه. لذلك يجب أن يكون الرقم في حسابك الإعلاني أعلى من عائد التعادل الحقيقي." },
      { q: "كم تكلفك الشحنة المرفوضة؟", a: "تدفع لشركة الشحن لإرسالها ثم لإرجاعها، دون أن تبيع شيئًا. المنتج يعود إلى مخزونك، لذلك لا نحسب تكلفته خسارة. إذا عاد المنتج تالفًا فخسارتك أكبر من الرقم الظاهر هنا." },
      { q: "ما الذي لا تشمله الحاسبة؟", a: "الضرائب والرواتب والإيجار والمصاريف الشهرية الأخرى. الربح هنا هو ما يتركه كل طلب لتغطيتها." },
    ] },
    cta: { title: "احصل على هذه الأرقام لكل منتجاتك من طلباتك الحقيقية.", body: "يقرأ Metrico طلباتك من Shopify وتكاليفك وإنفاقك الإعلاني، ويحسب عائد التعادل بدلًا منك. تجربة مجانية 14 يومًا للمتاجر المؤهلة.", button: "ثبّت التطبيق من Shopify" },
    private: "أرقامك تبقى في متصفحك، ولا يُرسل إلينا أي شيء تكتبه.",
    other: { label: "English", href: "/profit-calculator" },
  },
};
