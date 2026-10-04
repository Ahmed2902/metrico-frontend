import {
  answerStrideQuestion,
  buildMerchantBrief,
  type BriefInput,
  type MerchantBrief,
  type PixelEvidenceState,
  type StrideAnswer,
} from "./insights.engine";

const HIGH_CHANGE = 0.05;

export function buildVerifiedMerchantBrief(input: BriefInput): MerchantBrief {
  const safeInput = sanitizePixelEvidence(input);
  const brief = buildMerchantBrief(safeInput);
  const overview = input.dashboard.overview;
  const intelligence = input.dashboard.sections.intelligence;
  const revenueChange = overview.commerce.change.netOrderValue;
  const contributionChange = overview.profitability.change.contributionAfterAds;

  let headline = brief.headline;
  let attention = brief.attention;
  let positives = brief.positives;
  let actions = brief.actions;

  if (
    contributionChange != null
    && contributionChange < -HIGH_CHANGE
    && overview.profitability.current.contributionAfterAds != null
    && !((revenueChange ?? 0) > HIGH_CHANGE)
  ) {
    headline = `Contribution after ads fell ${formatChangeMagnitude(contributionChange)} versus the previous period`;
  }

  if (!intelligence.available) {
    positives = positives.filter((item) => item.id !== "positive-no-urgent");
    attention = [
      {
        id: "decision-engine-unavailable",
        tone: "warning",
        title: "Decision intelligence is temporarily unavailable",
        body: "Metrico can still explain the verified commerce and provider evidence below, but it cannot give an all-clear while the deterministic decision engine is unavailable.",
        href: "/app/intelligence",
        actionLabel: "Open decisions",
      },
      ...attention.filter((item) => item.id !== "decision-engine-unavailable"),
    ];

    if (!actions.length) {
      actions = [{
        id: "action-decision-engine-unavailable",
        priority: 0,
        title: "Restore decision intelligence before treating the store as all-clear",
        body: "The decision engine did not return evidence for this brief, so Metrico will not infer that no action is needed.",
        href: "/app/intelligence",
        actionLabel: "Open decisions",
      }];
    }

    if (/stable/i.test(headline)) {
      headline = "Business metrics are readable, but decision intelligence is temporarily unavailable";
    }
  }

  return {
    ...brief,
    headline,
    attention,
    positives,
    actions,
  };
}

export function answerVerifiedStrideQuestion(question: string, input: BriefInput): StrideAnswer {
  const normalized = question.trim().toLowerCase();
  const safeInput = sanitizePixelEvidence(input);

  if (isDataQualityQuestion(normalized)) {
    return dataQualityAnswer(safeInput);
  }

  if (!isSupportedQuestion(normalized)) {
    return unsupportedAnswer();
  }

  if (isPriorityQuestion(normalized) && !input.dashboard.sections.intelligence.available) {
    const brief = buildVerifiedMerchantBrief(input);
    const firstAction = brief.actions[0];
    return {
      topic: "priority",
      title: firstAction ? `Start with: ${firstAction.title}` : "Decision intelligence is temporarily unavailable",
      answer: firstAction
        ? `${firstAction.body} The deterministic decision engine is currently unavailable, so this priority comes only from the other verified evidence Metrico can still read.`
        : "Metrico cannot honestly give an all-clear or rank deterministic decisions while the decision engine is unavailable. Review data health or retry Decisions first.",
      details: brief.attention.slice(0, 4).map((item) => `${item.title}: ${item.body}`),
      actions: firstAction
        ? [{ label: firstAction.actionLabel, href: firstAction.href }, { label: "Open decisions", href: "/app/intelligence" }]
        : [{ label: "Open decisions", href: "/app/intelligence" }, { label: "Review data health", href: "/app/settings/data-quality" }],
      sources: brief.sources.filter((source) => source.state !== "unavailable").map((source) => source.label),
      caveat: "Decision-engine evidence is unavailable, so Metrico is not treating an empty recommendation set as proof that nothing needs attention.",
    };
  }

  return answerStrideQuestion(question, safeInput);
}

function sanitizePixelEvidence(input: BriefInput): BriefInput {
  const state = resolvedPixelState(input);
  if (state === "ready") return input;
  return { ...input, pixel: null, pixelState: state };
}

function resolvedPixelState(input: BriefInput): PixelEvidenceState {
  if (input.pixelState) return input.pixelState;
  return input.pixel ? "ready" : "inactive";
}

function isDataQualityQuestion(question: string) {
  return /data quality|data health|can i trust|trust (this|the|my) data|reliable|reliability|fresh data|data fresh|freshness|sync status|sync health|what data is missing|missing data|evidence quality|source of truth|where .*data.*come from|data source/.test(question);
}

function isPriorityQuestion(question: string) {
  return /what should|what do i|fix first|focus on first|priority|prioritize|action|do next/.test(question);
}

function isSupportedQuestion(question: string) {
  return /profit|margin|contribution|cogs|economics|making money|earn|ads|advert|meta|campaign|roas|cpa|ctr|cpm|spend|creative|inventory|stock|restock|reorder|sku|sold out|out of stock|conversion|checkout|cart|storefront|pixel|funnel|abandon|session|what should|what do i|fix first|focus on first|priority|prioritize|action|do next|revenue|sales|orders|performance|doing|business/.test(question);
}

function dataQualityAnswer(input: BriefInput): StrideAnswer {
  const overview = input.dashboard.overview;
  const pixelState = resolvedPixelState(input);
  const inventoryMode = overview.availability.inventoryMode;
  const shopifyReady = overview.availability.shopify.orderHistory.syncReady;
  const metaConnected = overview.availability.meta.connected;

  const pixelDetail = pixelState === "ready"
    ? `Metrico Pixel evidence is available${input.pixel?.dataQuality.state ? ` and reports ${input.pixel.dataQuality.state.toLowerCase().replace("_", " ")} data quality` : ""}.`
    : pixelState === "loading"
      ? "Metrico Pixel is active, but the current storefront evidence is still loading."
      : pixelState === "error"
        ? `Metrico Pixel is active, but the current evidence could not be loaded${input.pixelError ? `: ${input.pixelError}` : "."}`
        : "Metrico Pixel is not active for this store.";

  return {
    topic: "general",
    title: "Data quality and trust",
    answer: shopifyReady
      ? "Shopify commerce truth is ready. Metrico keeps Meta attribution, Pixel behavior and inventory trust separate so missing or weaker evidence cannot silently become business truth."
      : "Shopify is connected, but order-history coverage still needs attention. Treat long-window commerce conclusions as incomplete until that source is ready.",
    details: [
      `Shopify commerce: ${shopifyReady ? "order-history coverage is ready for current commerce analysis" : "order-history coverage still needs attention"}.`,
      `Meta Ads: ${metaConnected ? `${overview.availability.meta.selectedAdAccounts} selected account${overview.availability.meta.selectedAdAccounts === 1 ? "" : "s"}; provider attribution remains separate from Shopify truth` : "not connected, so paid-media explanations are limited"}.`,
      `Metrico Pixel: ${pixelDetail}`,
      `Inventory: mode is ${inventoryMode.toLowerCase()}; ${inventoryMode === "TRUSTED" ? "stock evidence may drive deterministic inventory actions" : "inventory remains diagnostic and cannot drive restock actions"}.`,
    ],
    actions: [
      { label: "Open data health", href: "/app/settings/data-quality" },
      { label: "Review integrations", href: "/app/integrations" },
      { label: "Review inventory trust", href: "/app/settings/inventory" },
    ],
    sources: ["Shopify commerce", "Meta Ads", "Metrico Pixel", "Inventory trust mode"],
    caveat: "Metrico reports the state of each source separately. It does not fill missing evidence with assumptions or blend foreign-currency provider data into store-currency economics.",
  };
}

function unsupportedAnswer(): StrideAnswer {
  return {
    topic: "general",
    title: "I can’t answer that from Metrico’s current verified evidence",
    answer: "Ask Metrico V1 only answers question families that map directly to data Metrico already calculates. I won’t substitute a generic business brief and pretend it answered an unsupported question.",
    details: [
      "You can ask about overall performance, revenue and orders.",
      "You can ask about post-ad economics and paid-media efficiency.",
      "You can ask about inventory risk, storefront conversion and abandonment.",
      "You can ask what to fix first or whether the underlying data is trustworthy and fresh.",
    ],
    actions: [],
    sources: [],
    caveat: "This limitation is intentional in V1: missing facts are surfaced as unsupported instead of being invented.",
  };
}

function formatChangeMagnitude(change: number) {
  return `${Math.abs(change * 100).toFixed(1)}%`;
}
