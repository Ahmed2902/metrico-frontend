"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  getUnifiedDecisions,
  unifiedRangeKey,
} from "@/modules/analytics/analytics.api";
import { useRecommendationLifecycle } from "@/modules/recommendations/recommendation-lifecycle";
import { useProductImage } from "@/modules/products/ProductMediaProvider";
import { ProductThumbnail } from "@/shared/components/ui/ProductThumbnail";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { api } from "@/shared/lib/api";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import type { IntelligenceView } from "../intelligence.selectors";
import type { RecommendationLifecycleState } from "../intelligence.types";
import {
  actionEvidence,
  commerceAction,
  decisionAction,
  evidenceLabel,
  groupActions,
  isActiveAction,
  type ActionGroup,
  type MerchantAction,
} from "../merchant-intelligence";
import {
  useCommerceSnapshot,
  IntelligenceHeader,
  IntelligenceState,
  ReviewPanel,
  styles,
  useIntelligenceScope,
  type IntelligenceScope,
} from "./IntelligenceWorkspace";
import { UnifiedRecommendationCard } from "./UnifiedRecommendationCard";

export function IntelligenceScreen({
  view = "all",
  commerceOnly = false,
}: {
  view?: IntelligenceView;
  commerceOnly?: boolean;
}) {
  const scope = useIntelligenceScope();
  if (!scope.store) return null;
  return (
    <ActionsWorkspace
      key={`${scope.store.id}:${scope.mode}:${unifiedRangeKey(scope.request)}`}
      scope={scope}
      view={view}
      commerceOnly={commerceOnly}
    />
  );
}
function ActionsWorkspace({
  scope,
  view,
  commerceOnly,
}: {
  scope: IntelligenceScope;
  view: IntelligenceView;
  commerceOnly: boolean;
}) {
  const storeId = scope.store!.id;
  const decisions = useApiResource(
    `unified-decisions:${storeId}:${unifiedRangeKey(scope.request)}`,
    ({ fresh }) => getUnifiedDecisions(storeId, scope.request, { fresh }),
  );
  const commerce = useCommerceSnapshot(scope);
  const lifecycle = useRecommendationLifecycle(
    storeId,
    decisions.data?.recommendations ?? [],
  );
  const [kind, setKind] = useState(
    view === "all" ? "ALL" : view === "risks" ? "RISK" : "OPPORTUNITY",
  );
  const [status, setStatus] = useState("ACTIVE");
  const [source, setSource] = useState(commerceOnly ? "commerce" : "ALL");
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const actions = [
    ...(decisions.error ? [] : (decisions.data?.recommendations ?? [])).map(
      (item) => decisionAction(item, lifecycle.getState(item)),
    ),
    ...(commerce.error ? [] : (commerce.data?.findings ?? [])).map((item) =>
      commerceAction(item, commerce.data?.products),
    ),
  ];
  const visible = actions.filter(
    (item) =>
      (kind === "ALL" || item.kind === kind) &&
      (source === "ALL" || item.source === source) &&
      (status === "ALL" ||
        (status === "ACTIVE" ? isActiveAction(item) : item.state === status)),
  );
  const groups = groupActions(visible);
  const priorities =
    status === "ACTIVE" || status === "OPEN" ? groups.slice(0, 3) : [];
  const others = groups.slice(priorities.length);
  const selectedGroup = selected
    ? groupActions(actions).find((item) => item.key === selected)
    : null;
  const canEdit =
    scope.mode !== "demo" &&
    ["OWNER", "ADMIN"].includes(scope.store!.role ?? "");
  const incomplete = Boolean(
    decisions.error ||
    commerce.error ||
    decisions.data?.evaluationBounds?.truncated ||
    decisions.data?.dataQuality?.items?.some(
      (item) => item.status !== "HEALTHY",
    ) ||
    (commerce.data && !commerce.data.readiness.complete),
  );
  const loading = decisions.loading || commerce.loading;
  const refresh = () => {
    void decisions.reload();
    void commerce.reload();
  };
  async function changeState(
    item: MerchantAction,
    next: RecommendationLifecycleState,
  ) {
    if (!canEdit || saving) return;
    setError(null);
    setSaving(item.id);
    try {
      if (item.recommendation)
        await lifecycle.setState(item.recommendation, next);
      else
        await api(`/v1/stores/${storeId}/commerce/findings`, {
          method: "PATCH",
          body: JSON.stringify({ key: item.finding!.key, state: next }),
        });
      if (!alive.current) return;
      if (item.recommendation) await decisions.reload();
      else await commerce.reload();
    } catch (cause) {
      if (alive.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "Review state could not be saved. Please retry.",
        );
    } finally {
      if (alive.current) setSaving(null);
    }
  }
  function filters(next: () => void) {
    next();
    setPage(1);
  }
  return (
    <div className={styles.page}>
      <IntelligenceHeader
        scope={scope}
        title="What needs your attention"
        description="Start with these priorities, then review the rest."
        refresh={refresh}
        busy={loading}
      />
      <p className={styles.note}>
        Advertising findings follow your channel and account selection. Shopify
        findings cover the whole store.{" "}
        {scope.mode === "demo" ? "Demo Data is simulated and read-only." : null}
      </p>
      <IntelligenceState resource={decisions} title="Advertising findings" />
      <IntelligenceState resource={commerce} title="Commerce findings" />
      {incomplete ? (
        <aside className={styles.notice} role="status">
          Some data is unavailable or incomplete. These findings cover only the
          evidence Metrico could evaluate.{" "}
          <Link href="/app/settings/data-quality">
            Review data availability →
          </Link>
          {commerce.data?.readiness.reason ? (
            <p>{commerce.data.readiness.reason}</p>
          ) : null}
        </aside>
      ) : null}
      {error && !selectedGroup ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.toolbar}>
        <div className={styles.tabs} role="group" aria-label="Finding type">
          {[
            ["ALL", "All"],
            ["RISK", "Risks"],
            ["OPPORTUNITY", "Opportunities"],
          ].map(([value, label]) => (
            <button
              key={value}
              aria-pressed={kind === value}
              onClick={() => filters(() => setKind(value))}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={styles.controls}>
          <select
            aria-label="Finding source"
            value={source}
            onChange={(event) => filters(() => setSource(event.target.value))}
          >
            <option value="ALL">All findings</option>
            <option value="decision">Advertising & tracking</option>
            <option value="commerce">Shopify commerce</option>
          </select>
          <select
            aria-label="Review status"
            value={status}
            onChange={(event) => filters(() => setStatus(event.target.value))}
          >
            {[
              ["ACTIVE", "Needs review"],
              ["OPEN", "Open"],
              ["REVIEWED", "Reviewed"],
              ["RESOLVED", "Resolved"],
              ["DISMISSED", "Dismissed"],
              ["ALL", "All statuses"],
            ].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {decisions.data || commerce.data ? (
        <>
          <div className={styles.summary}>
            <strong>
              {priorities.length}{" "}
              {priorities.length === 1 ? "priority" : "priorities"}
            </strong>
            <span>
              {others.length} other {others.length === 1 ? "item" : "items"} ·{" "}
              {visible.length} findings
            </span>
            {others.length ? (
              <a href="#other-findings">View the rest ↓</a>
            ) : null}
          </div>
          {priorities.length ? (
            <section className={styles.panel} aria-label="Top priorities">
              <div className={styles.panelHeading}>
                <h2>Start here</h2>
                <span className={styles.note}>Highest priority first</span>
              </div>
              {priorities.map((group) => (
                <ActionRow
                  key={group.key}
                  group={group}
                  currency={commerce.data?.currency}
                  review={() => {
                    setError(null);
                    setSelected(group.key);
                  }}
                />
              ))}
            </section>
          ) : null}
          {others.length ? (
            <section
              className={styles.panel}
              id="other-findings"
              aria-label="Other findings"
            >
              <div className={styles.panelHeading}>
                <h2>{priorities.length ? "Other findings" : "Findings"}</h2>
                <span className={styles.note}>{others.length} items</span>
              </div>
              {others.slice((page - 1) * 15, page * 15).map((group) => (
                <ActionRow
                  key={group.key}
                  group={group}
                  currency={commerce.data?.currency}
                  review={() => {
                    setError(null);
                    setSelected(group.key);
                  }}
                />
              ))}
              {others.length > 15 ? (
                <footer className={styles.pagination}>
                  <span>
                    Page {page} of {Math.ceil(others.length / 15)}
                  </span>
                  <button
                    className="secondary-button"
                    disabled={page === 1}
                    onClick={() => setPage((value) => value - 1)}
                  >
                    Previous
                  </button>
                  <button
                    className="secondary-button"
                    disabled={page * 15 >= others.length}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                  </button>
                </footer>
              ) : null}
            </section>
          ) : null}
          {!groups.length && !loading ? (
            <StatePanel
              title={
                incomplete
                  ? "No findings in the available data"
                  : "No findings in this view"
              }
              description={
                incomplete
                  ? "Some sources could not be evaluated. This is not an all-clear; review data availability or retry."
                  : "Try another review status or finding type. No supported finding matched these filters."
              }
            />
          ) : null}
        </>
      ) : null}
      <p className={styles.note}>
        Review suggestions before making changes. Metrico has not changed your
        ads. <Link href="/app/settings/data-quality">Data availability →</Link>
      </p>
      {selectedGroup ? (
        <ReviewPanel
          title="Review finding"
          close={() => {
            setSelected(null);
            setError(null);
          }}
        >
          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
          <p className={styles.note}>
            {selectedGroup.items.length} related{" "}
            {selectedGroup.items.length === 1 ? "finding" : "findings"} for{" "}
            {selectedGroup.primary.entity}.
          </p>
          {!canEdit ? (
            <p className={styles.notice}>
              {scope.mode === "demo"
                ? "Demo Data is read-only. Switch to Live Data to save a review."
                : "Only store owners and admins can update review status."}
            </p>
          ) : null}
          {selectedGroup.items.map((item) => (
            <section className={styles.reviewItem} key={item.id}>
              {item.recommendation ? (
                <UnifiedRecommendationCard
                  recommendation={item.recommendation}
                  lifecycleState={item.state}
                  lifecyclePending={saving !== null}
                  navigationScope={scope.request}
                  onLifecycleChange={
                    canEdit ? (next) => changeState(item, next) : undefined
                  }
                />
              ) : (
                <>
                  <span className={styles.eyebrow}>
                    Shopify commerce · {titleCase(item.state)}
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                  <div className={styles.next}>
                    <span>Suggested next step</span>
                    <strong>{item.next}</strong>
                  </div>
                  <h4>Supporting numbers</h4>
                  <dl className={styles.evidence}>
                    {Object.entries(item.finding!.evidence).map(
                      ([key, value]) => (
                        <div key={key}>
                          <dt>{evidenceLabel(key)}</dt>
                          <dd>
                            {value === null
                              ? "Unavailable"
                              : typeof value === "number"
                                ? formatNumber(value)
                                : value}
                          </dd>
                        </div>
                      ),
                    )}
                  </dl>
                  {item.finding!.limitations.length ? (
                    <aside className={styles.notice}>
                      <strong>Limits of this finding</strong>
                      <ul>
                        {item.finding!.limitations.map((value) => (
                          <li key={value}>{value}</li>
                        ))}
                      </ul>
                    </aside>
                  ) : null}
                  <p className={styles.note}>
                    Observed {commerce.data?.window.from}–
                    {commerce.data?.window.to}. Compared with{" "}
                    {commerce.data?.window.previousFrom}–
                    {commerce.data?.window.previousTo}.
                  </p>
                  <div className={styles.reviewActions}>
                    {item.productId ? (
                      <Link
                        className="secondary-button"
                        href={scope.href(`/app/products/${item.productId}`)}
                      >
                        View product
                      </Link>
                    ) : null}
                    {canEdit ? (
                      <label>
                        Review state
                        <select
                          aria-label={`Review state for ${item.title}`}
                          disabled={saving !== null}
                          value={item.state}
                          onChange={(event) =>
                            void changeState(
                              item,
                              event.target
                                .value as RecommendationLifecycleState,
                            )
                          }
                        >
                          {["OPEN", "REVIEWED", "RESOLVED", "DISMISSED"].map(
                            (value) => (
                              <option key={value} value={value}>
                                {titleCase(value)}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                    ) : null}
                  </div>
                </>
              )}
            </section>
          ))}
        </ReviewPanel>
      ) : null}
    </div>
  );
}
function ActionRow({
  group,
  currency,
  review,
}: {
  group: ActionGroup;
  currency?: string;
  review(): void;
}) {
  const item = group.primary;
  const image = useProductImage(item.productId);
  const evidence = actionEvidence(item);
  const recCurrency =
    typeof item.recommendation?.evidence.currency === "string"
      ? item.recommendation.evidence.currency
      : item.source === "commerce"
        ? currency
        : undefined;
  return (
    <article className={styles.actionRow}>
      <div className={styles.identity}>
        {item.productId ? (
          <ProductThumbnail src={image} title={item.entity} />
        ) : (
          <span className={styles.actionMark} aria-hidden="true">
            {item.source === "commerce" ? "S" : "↗"}
          </span>
        )}
        <div>
          <h3>{item.title}</h3>
          <p>{item.entity}</p>
          {group.items.length > 1 ? (
            <button className={styles.related} onClick={review}>
              +{group.items.length - 1} related{" "}
              {group.items.length === 2 ? "finding" : "findings"}
            </button>
          ) : null}
        </div>
      </div>
      <div className={styles.rowEvidence}>
        {evidence.length ? (
          <dl>
            {evidence.map(([key, value]) => (
              <div key={key}>
                <dt>{evidenceLabel(key)}</dt>
                <dd>{evidenceValue(key, value, recCurrency)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>{item.summary}</p>
        )}
        <p className={styles.suggestion}>{item.next}</p>
      </div>
      <div className={styles.rowActions}>
        {item.severity === "HIGH" || item.severity === "CRITICAL" ? (
          <span className={styles.priority}>High priority</span>
        ) : (
          <span className={styles.note}>{titleCase(item.state)}</span>
        )}
        <button
          className="secondary-button"
          aria-label={`Review ${item.title}`}
          onClick={review}
        >
          Review
        </button>
      </div>
    </article>
  );
}
function evidenceValue(key: string, value: unknown, currency?: string) {
  if (value === null || value === undefined) return "Unavailable";
  if (typeof value !== "number")
    return String(value).replaceAll("_", " ").toLowerCase();
  if (!Number.isFinite(value)) return "Unavailable";
  if (/roas/i.test(key)) return `${value.toFixed(2)}×`;
  if (/rate|share|ctr|coverage/i.test(key))
    return `${(value * 100).toFixed(1)}%`;
  if (/spend|revenue|contribution|value|cpc|cpm/i.test(key))
    return currency
      ? formatMoney(value, currency)
      : `${formatNumber(value)} · currency unavailable`;
  return formatNumber(value);
}
