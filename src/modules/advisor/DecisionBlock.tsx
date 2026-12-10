"use client";

import { Badge } from "@/shared/design-system";
import type { EvidenceItem, FindingDecision, FindingOutcome } from "./advisor-feed.api";
import type { StockLine } from "@/modules/products/stock-ads.model";
import { DECISION_LABEL, DECISION_TONE, changeText, decisionHeadline, heldDecisionCount, moneyAtStakeText, outcomeLine } from "./advisor-feed.model";

/* One decision, in words: what to do, what it would change, how much money is at stake and what it rests on.
   Advice only. An amount Metrico cannot price reads "Can't price this yet", never 0. A role that may not see money sees no money. */
export function DecisionBlock({ decision, currency, full = false, testid, outcome, evidence, stock }: { decision: FindingDecision; currency: string; full?: boolean; testid?: string; outcome?: FindingOutcome | null; evidence?: Pick<EvidenceItem, "key" | "value" | "state">[]; /** The stock numbers behind the decision (cover, lead time), shown inside the card. */ stock?: StockLine[] }) {
  const stake = moneyAtStakeText(decision.moneyAtStake, currency);
  const change = changeText(decision.change, currency);
  const result = outcomeLine(outcome);
  const held = decision.action === "FIX_TRACKING" && evidence ? heldDecisionCount(evidence) : null;
  return (
    <section className="mx-decision" aria-label="Suggested decision" data-testid={testid ?? "decision"} data-action={decision.action}>
      <p className="mx-decision-head">
        <Badge tone={DECISION_TONE[decision.action]}>{DECISION_LABEL[decision.action]}</Badge> <strong data-testid="decision-headline">{decisionHeadline(decision)}</strong>
      </p>
      {change ? <p className="mx-decision-change" data-testid="decision-change">{change}</p> : null}
      {stake ? (
        <p className="mx-decision-stake" data-testid="decision-stake" data-known={stake.known}>
          <span className="mx-note">Money at stake: </span>
          {stake.known ? <strong>{stake.text}</strong> : <span className="mx-unknown" data-value-state="unknown">{stake.text}</span>}
          {stake.range ? <span className="mx-note" data-testid="decision-range"> (between {stake.range})</span> : null}
          {full && decision.moneyAtStake.basis ? <small className="mx-note" style={{ display: "block" }} data-testid="decision-basis">{decision.moneyAtStake.basis}</small> : null}
        </p>
      ) : null}
      {held !== null ? <p className="mx-note" style={{ margin: 0 }} data-testid="decision-held">{held} {held === 1 ? "decision is" : "decisions are"} held back until tracking can be trusted.</p> : null}
      {result ? <p className="mx-decision-outcome" style={{ margin: 0 }} data-testid="decision-outcome" data-verdict={outcome!.verdict}><Badge tone={result.tone}>{result.label}</Badge> {result.text}</p> : null}
      {stock && stock.length ? (
        <dl className="mx-kv-grid" aria-label="The stock behind this" data-testid="decision-stock">
          {stock.map((l) => <div key={l.key}><dt>{l.label}</dt><dd>{l.unknown ? <span className="mx-unknown" data-value-state="unknown">Unknown</span> : l.text}</dd></div>)}
        </dl>
      ) : null}
      {decision.blockedBy.length ? (
        <ul className="mx-plain" aria-label="What is needed first" data-testid="decision-blocked">
          {decision.blockedBy.map((b) => <li key={b.code} data-code={b.code}><Badge tone="info">Needed first</Badge> {b.message}</li>)}
        </ul>
      ) : null}
      {full ? (
        <>
          {decision.because.length ? (
            <div data-testid="decision-because">
              <h3 className="mx-section-title">Because</h3>
              <ul className="mx-plain">{decision.because.map((b, i) => <li key={`${b.domain}-${i}`}><Badge tone="neutral">{b.domain.toLowerCase().replace(/_/g, " ")}</Badge> {b.summary}</li>)}</ul>
            </div>
          ) : null}
          {decision.reviewAfterDays !== null ? <p className="mx-note" style={{ margin: 0 }} data-testid="decision-review">Check again in {decision.reviewAfterDays} {decision.reviewAfterDays === 1 ? "day" : "days"}.</p> : null}
          {decision.alsoConsidered.length ? (
            <div data-testid="decision-also">
              <h3 className="mx-section-title">Also considered</h3>
              <ul className="mx-plain">{decision.alsoConsidered.map((a) => <li key={`${a.ruleId}-${a.action}`}><Badge tone="neutral">{DECISION_LABEL[a.action]}</Badge> {a.summary}</li>)}</ul>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
