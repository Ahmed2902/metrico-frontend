export function Sparkline({ points, label = "Recent trend" }: { points: number[]; label?: string }) {
  const finite = points
    .map((value, index) => ({ value, index }))
    .filter((point) => Number.isFinite(point.value));
  if (finite.length < 2) return null;

  const width = 104;
  const height = 36;
  const min = Math.min(...finite.map((point) => point.value));
  const max = Math.max(...finite.map((point) => point.value));
  const range = max - min || 1;
  const step = width / Math.max(1, points.length - 1);
  const path = finite
    .map((point, plottedIndex) => {
      const x = point.index * step;
      const y = height - ((point.value - min) / range) * (height - 6) - 3;
      return `${plottedIndex === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg className="v3-sparkline" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} preserveAspectRatio="none">
      <path d={path} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
