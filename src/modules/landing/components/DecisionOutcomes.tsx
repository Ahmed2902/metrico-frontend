const outcomes = [
  ["SCALE", "There is evidence and capacity for more demand.", "Performance is credible, the promoted product has runway, and a controlled increase is supportable."],
  ["HOLD", "Changing the system adds more risk than upside.", "Performance and business constraints are balanced. Keep learning without forcing a move."],
  ["REDUCE", "Demand is outrunning a safe business constraint.", "Lower paid pressure when stock, replenishment, efficiency, or another constraint makes current spend unsafe."],
  ["PAUSE", "Continuing spend creates a clear negative outcome.", "Stop buying incremental demand when the evidence says the business cannot safely absorb it."],
  ["TEST", "There is upside, but not enough evidence for a large move.", "Use a smaller experiment when the signal is promising but not mature enough to scale confidently."],
  ["MORE DATA", "The right answer is not always an action.", "When mapping, attribution, history, or optimization signal is weak, Northstar should say so instead of inventing certainty."],
] as const;

export function DecisionOutcomes() {
  return (
    <section id="decisions" className="nl-outcomes" data-track-view="decision_outcomes_view">
      <div className="container-landing">
        <header className="nl-section-head">
          <p className="landing-kicker landing-kicker-green"><i /> Decision outcomes</p>
          <h2>A recommendation should be specific.<br /><span>Confidence should be visible.</span></h2>
          <p>Northstar is not built around one permanent “scale or pause” rule. The correct action changes with the quality of the evidence and the business context behind it.</p>
        </header>
        <div className="nl-outcome-grid">
          {outcomes.map(([label, title, copy]) => (
            <article className={`nl-outcome nl-outcome-${label.toLowerCase().replace(" ", "-")}`} key={label}>
              <span>{label}</span>
              <strong>{title}</strong>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
