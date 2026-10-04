# Metrico Insights / Merchant Analyst

Metrico Insights is the explanation layer on top of existing verified read models. It is intentionally not a second analytics engine.

## Contract

The merchant experience follows this order:

1. calculate facts in existing Metrico read models
2. preserve source-of-truth boundaries
3. identify deterministic movement / risk
4. translate those facts into plain English
5. offer links back to the underlying evidence

The explanation layer must never invent a missing metric, currency conversion, causal explanation, inventory forecast, or accounting-profit number.

## Sources

- Shopify: commerce truth for orders, refunds, product economics and inventory
- Meta: provider-attributed delivery, purchases, purchase value and ROAS
- Metrico Pixel: first-party observed sessions and funnel behavior
- Decision engine: deterministic recommendations and lifecycle state

Provider attribution remains provider evidence. It is not relabeled as Shopify purchase truth.

## V1 Ask Metrico

V1 uses deterministic question classification and response builders. Supported intent families include:

- business performance
- post-ad economics
- advertising efficiency
- inventory / stock pressure
- storefront conversion and abandonment
- what to prioritize first

A free-text question is routed to one of those evidence-backed explanations. This gives merchants a chat-like experience without letting an LLM calculate or hallucinate business facts.

## Future LLM layer

An LLM can later sit above the same verified context as a phrasing and conversational layer. The safe architecture is:

`read models -> deterministic facts -> typed explanation context -> LLM phrasing -> evidence links`

The LLM should not calculate metrics from raw payloads. It should receive already-calculated facts and source labels, and its output should remain auditable against those facts.

## UX rules

- lead with the conclusion, not raw JSON
- express fractional changes as percentages (`0.29` -> `29%`)
- express ROAS as a ratio (`2.29x`)
- keep money attached to its actual currency
- explain when Meta purchase values are fractional provider-attribution values
- distinguish correlation / movement from proven causation
- show limitations when cost coverage, Pixel quality, inventory trust or currency scope makes an explanation incomplete
