# Metrico Workspace V2

## Product principle

Metrico is not a second Shopify Admin and it is not a generic analytics dashboard.

The workspace should help a merchant answer four questions quickly:

1. What changed in the business?
2. What deserves attention now?
3. What should I do next, and why?
4. Can I trust the evidence behind that recommendation?

The interface should expose merchant jobs rather than the internal data model.

## Primary information architecture

Permanent sidebar navigation is intentionally limited to:

- **Home** — business pulse, priority findings, product/supply context, data health.
- **Decisions** — deterministic findings with evidence, confidence and persisted merchant workflow state.
- **Advertising** — Meta performance with Campaigns / Ad sets / Ads / Creatives as tabs.
- **Products** — Shopify product economics, inventory and paid exposure context.
- **Mappings** — merchant confirmation/override of Meta ad → Shopify product/variant/collection targets.
- **Storefront** — Metrico Pixel behavior with Sessions and Attribution as contextual subviews.
- **Integrations** — Shopify, Meta and Pixel connection/setup health.
- **Settings** — data quality, inventory trust and workspace configuration.

Orders, Customers, Collections, Inventory, Locations, Reports and Activity remain valid routes. They are contextual/secondary resources rather than permanent top-level navigation.

## Mappings are a first-class workflow

The backend already supports automatic mappings, merchant confirmation, manual product/variant targets and manual Shopify collection targets. The workspace must make this capability obvious rather than burying it under Advertising.

Rules:

- merchant-confirmed evidence wins over automatic inference until the merchant changes it;
- exact deterministic mappings are preferred to inferred mappings;
- shared/multi-product spend remains shared unless Metrico has evidence to allocate it;
- Metrico must not fabricate product-level spend allocation;
- Shopify Collections remain Shopify-owned in V1; Metrico reads, analyzes and maps to them but does not create/edit/delete them;
- a future Metrico-only grouping feature should be called **Product Groups**, not Collections.

## Visual system

`workspace-v2.css` is the forward workspace design layer while legacy routes are migrated.

Do not add another workspace theme/refinement stylesheet. New workspace primitives and tokens belong in v2. Legacy style files are compatibility-only and should be removed route-by-route once no longer referenced.

### Direction

The target is restrained operational software: Shopify Admin × Linear × institutional analytics.

Avoid:

- neon/AI-dashboard aesthetics;
- glassmorphism;
- decorative gradients as primary structure;
- cards for every individual metric;
- tiny 10–12px body copy everywhere;
- exposing every backend entity in permanent navigation;
- semantic green as a brand accent.

Use:

- neutral dark/light surfaces;
- indigo as the restrained brand/accent color;
- green/red/amber only for semantic state;
- strong tables for dense structured data;
- clear typography and generous numeric hierarchy;
- evidence and limitations near decisions;
- compact subnavigation for related entity views.

## Page responsibilities

### Home

Home is a summary, not an encyclopedia.

It should contain:

- net order value / current business pulse;
- a few important blended signals such as MER, contribution after ads and Meta spend;
- the highest-priority decisions;
- a concise product/inventory watch area;
- data-source health.

Deep order, inventory, attribution and source details belong on their dedicated routes.

### Decisions

Decisions is the primary product surface.

Each finding should communicate:

- action (`REDUCE`, `HOLD`, `TEST`, `INVESTIGATE`, etc.);
- severity;
- what happened;
- recommended next step;
- confidence and evidence quality;
- limitations;
- deterministic rule/basis;
- merchant lifecycle state (open/reviewed/resolved/dismissed).

V1 remains advisory. Metrico does not automatically change budgets or delivery.

### Advertising

Campaigns, ad sets, ads and creatives are tabs in one Advertising workspace. Mapping is a separate primary workflow because it connects paid media to commerce intelligence rather than merely describing Meta hierarchy.

Meta-attributed value/ROAS must remain clearly identified as provider evidence and must not silently replace Shopify order truth.

### Products

Products should emphasize economics, inventory and paid exposure rather than duplicate Shopify catalog management.

Shopify Collections and Inventory are contextual product subviews.

### Storefront

Storefront represents first-party Metrico Pixel evidence. Behavior overview, Sessions and Attribution are one conceptual workspace. Attribution remains descriptive observed-journey evidence, not causal lift or incrementality.

## Migration rule

Secondary routes can keep legacy component internals while the V2 shell is rolled out, but any route promoted to the primary workspace must be reviewed for:

- clear responsibility;
- empty/loading/error states;
- mobile behavior;
- source labeling;
- cross-store isolation;
- links into the new primary IA;
- compatibility with both workspace themes.

Do not remove a legacy route merely to simplify navigation; hide it from permanent navigation first, preserve deep links, and migrate or redirect deliberately.

## Validation checkpoint

PR validation must pass lint, TypeScript, the production Next build, and the synthetic intelligence scenario UI before this workspace is considered mergeable.

The final checkpoint should run against the complete canonical-route migration, including Storefront subviews, Product subviews, legacy alias redirects, Integrations, and Settings framing.
