"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { getPixelBehaviorOverview } from "@/modules/pixel/pixel.api";
import { pixelLiveRange } from "@/modules/pixel/pixel-live-range";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { getOverviewDashboard } from "@/modules/overview/overview.api";
import {
  answerStrideQuestion,
  buildMerchantBrief,
  type MerchantInsight,
  type PixelEvidenceState,
  type StrideAnswer,
} from "../insights.engine";

const PRESET_QUESTIONS = [
  "What should I fix first?",
  "Why did my performance change?",
  "How are my ads performing?",
  "Is inventory at risk?",
  "How is my storefront converting?",
  "How are my post-ad economics?",
];

export function InsightsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const dashboard = useApiResource(
    storeId ? `analytics-dashboard:${storeId}` : null,
    ({ fresh }) => getOverviewDashboard(storeId!, { fresh }),
  );
  const pixelInstalled = store?.pixelInstallation?.status === "ACTIVE";
  const liveRange = pixelLiveRange(store?.ianaTimezone ?? "UTC", 30);
  const pixel = useApiResource(
    storeId && pixelInstalled ? `overview-pixel:${storeId}:${liveRange.from}:${liveRange.to}` : null,
    () => getPixelBehaviorOverview(storeId!, liveRange),
  );

  const [question, setQuestion] = useState("");
  const [askedQuestion, setAskedQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState<StrideAnswer | null>(null);

  const pixelState: PixelEvidenceState = !pixelInstalled
    ? "inactive"
    : pixel.error
      ? "error"
      : pixel.data
        ? "ready"
        : "loading";

  const brief = useMemo(() => {
    if (!dashboard.data || !dashboard.data.overview.availability.shopify.connected) return null;
    return buildMerchantBrief({
      dashboard: dashboard.data,
      pixel: pixel.data ?? null,
      pixelState,
      pixelError: pixel.error,
    });
  }, [dashboard.data, pixel.data, pixel.error, pixelState]);

  useEffect(() => {
    if (!askedQuestion || !dashboard.data || !dashboard.data.overview.availability.shopify.connected) return;
    setAnswer(answerStrideQuestion(askedQuestion, {
      dashboard: dashboard.data,
      pixel: pixel.data ?? null,
      pixelState,
      pixelError: pixel.error,
    }));
  }, [askedQuestion, dashboard.data, pixel.data, pixel.error, pixelState]);

  if (!store) return null;

  if (dashboard.loading && !dashboard.data) {
    return (
      <div className="feature-page v3-insights-page">
        <PageHeader eyebrow="Merchant analyst" title="Insights" description="Turning verified store evidence into plain-English business explanations." />
        <StatePanel title="Reading your business…" description="Stride is combining commerce, advertising, inventory, decisions and storefront evidence into one brief." />
      </div>
    );
  }

  if (dashboard.error || !dashboard.data) {
    return (
      <div className="feature-page v3-insights-page">
        <PageHeader eyebrow="Merchant analyst" title="Insights" description="Plain-English explanations grounded in Stride data." />
        <StatePanel
          tone="error"
          title="Insights could not be built."
          description={dashboard.error ?? "The business dashboard did not return enough evidence to generate the brief."}
          action={<button className="secondary-button" type="button" onClick={() => void dashboard.reload()}>Retry</button>}
        />
      </div>
    );
  }

  if (!dashboard.data.overview.availability.shopify.connected) {
    return (
      <div className="feature-page v3-insights-page">
        <PageHeader eyebrow="Merchant analyst" title="Insights" description="Plain-English explanations grounded in verified Stride data." />
        <StatePanel
          eyebrow="SHOPIFY REQUIRED"
          title="Connect Shopify before Stride explains the business."
          description="Insights will not turn placeholder or disconnected commerce values into merchant conclusions. Shopify orders, refunds and product economics establish the commerce source of truth first."
          action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>}
        />
      </div>
    );
  }

  if (!brief) {
    return (
      <div className="feature-page v3-insights-page">
        <PageHeader eyebrow="Merchant analyst" title="Insights" description="Plain-English explanations grounded in Stride data." />
        <StatePanel tone="error" title="Insights could not be built." description="The current verified evidence was not sufficient to generate the brief." />
      </div>
    );
  }

  const ask = (rawQuestion: string) => {
    const clean = rawQuestion.trim();
    if (!clean) return;
    setAskedQuestion(clean);
    setQuestion(clean);
    setAnswer(answerStrideQuestion(clean, {
      dashboard: dashboard.data!,
      pixel: pixel.data ?? null,
      pixelState,
      pixelError: pixel.error,
    }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    ask(question);
  };

  const refresh = async () => {
    setAnswer(null);
    setAskedQuestion(null);
    await dashboard.reload();
    if (pixelInstalled) await pixel.reload();
  };

  return (
    <div className="feature-page v3-insights-page">
      <PageHeader
        eyebrow="Merchant analyst"
        title="Insights"
        description="Your store explained in plain English. Stride calculates the facts first, then translates those verified facts into merchant language."
        actions={<>
          <button className="secondary-button" type="button" disabled={dashboard.loading || pixel.loading} onClick={() => void refresh()}>Refresh brief</button>
          <Link className="primary-button" href="/app/intelligence">Open decisions</Link>
        </>}
      />

      <section className="v3-insights-hero">
        <div className="v3-insights-hero-copy">
          <div className="v3-insights-kicker"><span className="v3-insights-status-dot" />Deterministic business brief</div>
          <h2>{brief.headline}</h2>
          <p>{brief.summary}</p>
          <div className="v3-insights-meta">
            <span>{brief.period}</span>
            <span>Facts calculated by Stride</span>
            <span>No LLM required for V1</span>
          </div>
        </div>
        <div className="v3-insights-hero-actions">
          <Link href="/app/analytics">Performance</Link>
          <Link href="/app/ads">Advertising</Link>
          <Link href="/app/inventory">Inventory</Link>
          <Link href="/app/behavior">Storefront</Link>
        </div>
      </section>

      <div className="v3-insights-layout">
        <main className="v3-insights-brief">
          <BriefSection
            eyebrow="What changed"
            title="The business movement Stride can verify"
            description="Current period compared with the immediately preceding period."
            items={brief.changes}
            empty="No reliable period-over-period movement is available yet."
          />

          <BriefSection
            eyebrow="Needs attention"
            title="The issues worth looking at first"
            description="Decision-engine findings, economics pressure, trusted inventory risk and evidence-quality warnings are prioritized here."
            items={brief.attention}
            empty="No urgent issue is currently surfaced from the evidence available to this brief."
          />

          <BriefSection
            eyebrow="Positive signals"
            title="What is moving in the right direction"
            description="Stride keeps improvements visible so the brief is not just a list of problems."
            items={brief.positives}
            empty="No strong positive period-over-period signal crossed the explanation threshold yet."
          />

          <section className="v3-insights-section">
            <div className="v3-insights-section-head">
              <div>
                <span>What I&apos;d do next</span>
                <h2>A practical order of operations</h2>
                <p>These steps come from deterministic findings and observed data, not invented strategy.</p>
              </div>
            </div>
            {brief.actions.length ? (
              <ol className="v3-insights-actions">
                {brief.actions.map((item, index) => (
                  <li key={item.id}>
                    <span>{index + 1}</span>
                    <div><strong>{item.title}</strong><p>{item.body}</p></div>
                    <Link href={item.href}>{item.actionLabel} →</Link>
                  </li>
                ))}
              </ol>
            ) : <div className="v3-insights-empty">No immediate deterministic action is required from the evidence currently available.</div>}
          </section>

          <section className="v3-insights-section">
            <div className="v3-insights-section-head">
              <div>
                <span>Evidence & trust</span>
                <h2>What this explanation is based on</h2>
                <p>Stride keeps sources separate so Shopify truth, Meta attribution and first-party Pixel evidence are not silently blended.</p>
              </div>
              <Link className="text-action" href="/app/settings/data-quality">Open data health →</Link>
            </div>
            <div className="v3-insights-source-grid">
              {brief.sources.map((source) => (
                <article className={`v3-insights-source v3-insights-source-${source.state}`} key={source.label}>
                  <div><i /><strong>{source.label}</strong></div>
                  <p>{source.detail}</p>
                </article>
              ))}
            </div>
          </section>
        </main>

        <aside className="v3-ask-stride" aria-label="Ask Stride">
          <div className="v3-ask-stride-head">
            <div className="v3-ask-orb">S</div>
            <div>
              <span>Ask Stride</span>
              <strong>Ask about your store</strong>
              <small>Grounded in the same verified evidence above.</small>
            </div>
          </div>

          <div className="v3-ask-presets" aria-label="Suggested questions">
            {PRESET_QUESTIONS.map((preset) => (
              <button type="button" key={preset} onClick={() => ask(preset)}>{preset}</button>
            ))}
          </div>

          <div className="v3-ask-conversation" aria-live="polite">
            {!answer ? (
              <div className="v3-ask-welcome">
                <strong>Try asking:</strong>
                <p>“Why did my profit fall even though revenue went up?” or “What should I fix first?”</p>
                <small>V1 uses deterministic question routing. It explains Stride&apos;s verified metrics; it does not invent missing business facts.</small>
              </div>
            ) : (
              <>
                <div className="v3-chat-message v3-chat-user"><span>You</span><p>{askedQuestion}</p></div>
                <div className="v3-chat-message v3-chat-stride">
                  <span>Stride</span>
                  <h3>{answer.title}</h3>
                  <p>{answer.answer}</p>
                  {answer.details.length ? <ul>{answer.details.map((detail) => <li key={detail}>{detail}</li>)}</ul> : null}
                  {answer.caveat ? <div className="v3-ask-caveat"><strong>Important context</strong><p>{answer.caveat}</p></div> : null}
                  <div className="v3-ask-sources"><span>Based on</span>{answer.sources.map((source) => <b key={source}>{source}</b>)}</div>
                  {answer.actions.length ? <div className="v3-ask-actions">{answer.actions.map((action) => <Link href={action.href} key={`${action.href}:${action.label}`}>{action.label} →</Link>)}</div> : null}
                </div>
              </>
            )}
          </div>

          <form className="v3-ask-form" onSubmit={submit}>
            <label htmlFor="ask-stride-input">Ask a question about this store</label>
            <div>
              <input
                id="ask-stride-input"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Why did efficiency get worse?"
                autoComplete="off"
              />
              <button type="submit" disabled={!question.trim()}>Ask</button>
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
}

function BriefSection({
  eyebrow,
  title,
  description,
  items,
  empty,
}: {
  eyebrow: string;
  title: string;
  description: string;
  items: MerchantInsight[];
  empty: string;
}) {
  return (
    <section className="v3-insights-section">
      <div className="v3-insights-section-head">
        <div><span>{eyebrow}</span><h2>{title}</h2><p>{description}</p></div>
      </div>
      {items.length ? (
        <div className="v3-insight-list">
          {items.map((item) => (
            <article className={`v3-insight-row v3-insight-${item.tone}`} key={item.id}>
              <i />
              <div><strong>{item.title}</strong><p>{item.body}</p></div>
              {item.href && item.actionLabel ? <Link href={item.href}>{item.actionLabel} →</Link> : null}
            </article>
          ))}
        </div>
      ) : <div className="v3-insights-empty">{empty}</div>}
    </section>
  );
}
