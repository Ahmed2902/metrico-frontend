export function Delta({
  value,
  label = "vs previous period",
  inverse = false,
  compact = false,
}: {
  value: number | null | undefined;
  label?: string;
  inverse?: boolean;
  compact?: boolean;
}) {
  if (value == null || !Number.isFinite(value)) {
    return <span className="v3-delta v3-delta-neutral">No comparison</span>;
  }

  const positive = value > 0;
  const negative = value < 0;
  const favorable = inverse ? negative : positive;
  const unfavorable = inverse ? positive : negative;
  const direction = positive ? "↑" : negative ? "↓" : "→";
  const tone = favorable ? "good" : unfavorable ? "bad" : "neutral";
  const percent = `${Math.abs(value * 100).toFixed(Math.abs(value) >= 0.1 ? 1 : 2)}%`;

  return (
    <span className={`v3-delta v3-delta-${tone}`}>
      <strong>{direction} {percent}</strong>
      {!compact ? <span>{label}</span> : null}
    </span>
  );
}
