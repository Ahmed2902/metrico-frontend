import { useId } from "react";

export function MiniSparkline({
  values,
  tone = "teal",
  label = "Metric trend",
}: {
  values: number[];
  tone?: "teal" | "blue" | "purple" | "amber" | "rose";
  label?: string;
}) {
  const id = useId().replaceAll(":", "");
  const finite = values.filter(Number.isFinite);
  if (finite.length < 2) return <span className="stride-sparkline-empty" aria-hidden="true" />;

  const width = 120;
  const height = 32;
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  const range = max - min || 1;
  const points = finite.map((value, index) => {
    const x = (index / Math.max(1, finite.length - 1)) * width;
    const y = height - 2 - ((value - min) / range) * (height - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  const area = `0,${height} ${points} ${width},${height}`;
  const gradientId = `spark-${id}`;

  return (
    <svg className={`stride-sparkline stride-sparkline-${tone}`} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} preserveAspectRatio="none">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" className="stride-sparkline-fill-start" />
          <stop offset="100%" className="stride-sparkline-fill-end" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${gradientId})`} />
      <polyline points={points} fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
