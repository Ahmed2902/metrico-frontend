# Metrico UI Decision System

## Product objective

Metrico should not try to reproduce Shopify Analytics or Meta Ads Manager with a different color palette. Both products are mature inside their own domains. Metrico earns its UI advantage by making cross-source decisions easier to understand than either platform can make them alone.

The core question for every important screen is:

> What can a Shopify merchant understand or decide here that would otherwise require switching between Shopify, Meta, spreadsheets, and manual reasoning?

## The hierarchy

Every major analytical surface should answer these questions in order:

1. **What happened?**
2. **How meaningful is it?**
3. **What evidence supports it?**
4. **What is uncertain or missing?**
5. **Where should the merchant inspect next?**

Numbers without context are supporting evidence, not the product.

## Metrico-specific advantages to visualize

Prioritize visuals that combine datasets or preserve evidence boundaries:

- Shopify revenue vs paid spend over time.
- Revenue → COGS → contribution before ads → paid spend → contribution after ads.
- Product × Ads mapping coverage and unmapped/shared spend.
- Paid demand vs inventory / days cover.
- Creative performance changes and fatigue evidence.
- Storefront journey evidence linked to Shopify orders and ad identity.
- Pixel / signal health once downstream Meta delivery evidence is available.
- Deterministic findings with direct drill-down to their supporting evidence.

Generic single-source charts should exist only when they materially improve comprehension.

## Truth and provenance rules

- The backend owns analytical truth. Do not build store-wide business metrics from paginated or sampled frontend lists.
- Never silently blend incompatible currencies, attribution models, dates, or evidence levels.
- Keep Shopify, Meta, mapped, and Metrico-derived values visually identifiable where provenance matters.
- If evidence is incomplete, say so in the surface. Do not manufacture a score, margin, attribution, prediction, or recommendation to keep the UI visually full.
- A missing number with a useful reason is better than a precise-looking guess.

## Dashboard behavior

The Overview should be understandable in roughly five seconds:

- First: business outcome and trend.
- Second: paid-media cost and blended efficiency.
- Third: profitability when cost coverage permits it.
- Fourth: the highest-priority findings and data-health limitations.
- Fifth: operational context such as inventory pressure and recent commerce activity.

Avoid making the Overview a configurable wall of unrelated cards until real merchant usage proves that customization is needed.

## Chart rules

Every chart must have a specific business question. If the question cannot be stated in one sentence, reconsider the visualization.

Charts should provide, when relevant:

- readable axes and units;
- hover and keyboard-accessible detail;
- current vs comparison context;
- direct drill-down actions;
- loading, empty, limited-data, and error states;
- explicit source/currency/attribution caveats where they affect interpretation;
- responsive layouts without unreadably small text;
- reduced-motion behavior when animation is used.

Do not add a chart only because the page looks empty.

## Recommendation rules

Do not label something **Scale**, **Pause**, **Kill**, or make an exact budget recommendation from a relative chart position alone.

Action language requires a defensible rule, merchant-specific target, or validated model. Until then use evidence-oriented language such as:

- Higher ROAS than visible peers
- Spend rising while ROAS falls
- Creative performance weakening
- Paid demand approaching low inventory
- Mapping coverage incomplete
- Cost coverage insufficient for contribution analysis

## Visual style

Metrico should feel like a premium operating console, not a landing page inside the application.

- Dense enough for professionals, but never zoomed-out or tiny.
- Strong hierarchy rather than excessive borders.
- Neutral surfaces with semantic color reserved for meaning.
- Use the canonical `--ws-*` workspace tokens instead of raw page-specific palettes.
- Prefer restrained radius and shadow depth.
- Keep numeric alignment and tabular numerals consistent.
- Preserve dark and light mode through shared tokens instead of page-specific overrides.
- Keep hover/focus states obvious and accessible.

## Tables

Tables remain valuable for exact inspection. Charts do not replace them.

Use the pattern:

> visual summary → finding/context → detailed table → drill-down

Tables should support scanning with strong primary labels, subdued IDs/context, consistent metric formatting, and explicit status/evidence badges.

## What not to optimize for

Do not optimize Metrico for:

- the number of charts;
- the number of KPI cards;
- decorative animation;
- copying Shopify or Meta pixel-for-pixel;
- showing every available metric at once;
- fake AI confidence;
- generic dashboard customization before merchant demand validates it.

## Quality bar for a new analytics PR

Before merging a new analytical surface, verify:

- Is the underlying metric backend-owned and complete for the claimed scope?
- Does the visualization answer a merchant question faster than a table alone?
- Is uncertainty visible?
- Is source provenance clear where necessary?
- Can a keyboard user inspect interactive data?
- Does it work at desktop and mobile widths?
- Does it work in both themes through tokens?
- Does the empty/error/limited state still explain what is happening?
- Is there a logical next action or drill-down?
- Would this still be useful if all decorative styling were removed?

If the last answer is no, the surface is probably decoration rather than product value.
