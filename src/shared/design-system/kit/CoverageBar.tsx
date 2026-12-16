import Link from "next/link";

/* How complete the inputs are: "8 of 10 variants have a cost", a bar, and a button to fix it. The numbers are the ones the API sent. */
export function CoverageBar({ coverage, noun, actionLabel, href, onAction }: { coverage: { known: number; total: number }; /** What the count is about, for example "variants have a cost". */ noun: string; actionLabel?: string; href?: string; onAction?: () => void }) {
  const { known, total } = coverage;
  const text = `${known} of ${total} ${noun}`;
  const complete = known >= total;
  return (
    <div className="mx-coverage" data-complete={complete || undefined}>
      <div className="mx-coverage-row">
        <span className="mx-coverage-text">{text}</span>
        {!complete && actionLabel ? (href ? <Link className="mx-button mx-button-secondary" href={href}>{actionLabel}</Link> : <button type="button" className="mx-button mx-button-secondary" onClick={onAction}>{actionLabel}</button>) : null}
      </div>
      <div className="mx-coverage-track" role="progressbar" aria-label={text} aria-valuemin={0} aria-valuemax={total} aria-valuenow={known} aria-valuetext={text}>
        <span style={{ inlineSize: total > 0 ? `${(known / total) * 100}%` : "0%" }} />
      </div>
    </div>
  );
}
