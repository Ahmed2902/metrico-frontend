type DeltaTone = "good" | "bad" | "neutral";

export function DeltaIndicator({
  value,
  inverse = false,
  label = "vs previous period",
  compact = false,
}: {
  value: number | null | undefined;
  inverse?: boolean;
  label?: string;
  compact?: boolean;
}) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className="stride-delta stride-delta-neutral">— {compact ? "" : label}</span>;
  }

  const tone = deltaTone(value, inverse);
  const arrow = value > 0 ? "↑" : value < 0 ? "↓" : "→";
  const percentage = Math.abs(value) * 100;
  const formatted = `${percentage >= 100 ? percentage.toFixed(0) : percentage.toFixed(1)}%`;

  return (
    <span className={`stride-delta stride-delta-${tone}`}>
      <b aria-hidden="true">{arrow}</b>
      <strong>{formatted}</strong>
      {compact ? null : <span>{label}</span>}
    </span>
  );
}

export function deltaTone(value: number | null | undefined, inverse = false): DeltaTone {
  if (value === null || value === undefined || !Number.isFinite(value) || value === 0) return "neutral";
  const improving = inverse ? value < 0 : value > 0;
  return improving ? "good" : "bad";
}
