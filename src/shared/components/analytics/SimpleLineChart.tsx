export type LineSeries = {
  key: string;
  label: string;
  values: number[];
  tone?: "commerce" | "paid" | "profit" | "warning" | "danger" | "info";
  format?: (value: number) => string;
};

export function SimpleLineChart({
  labels,
  series,
  height = 290,
  yLabel,
}: {
  labels: string[];
  series: LineSeries[];
  height?: number;
  yLabel?: string;
}) {
  const width = 760;
  const chartLeft = 50;
  const chartRight = 18;
  const chartTop = 20;
  const chartBottom = 42;
  const plotWidth = width - chartLeft - chartRight;
  const plotHeight = height - chartTop - chartBottom;
  const allValues = series.flatMap((item) => item.values).filter((value) => Number.isFinite(value));
  if (!allValues.length || labels.length < 2) return <div className="v3-chart-empty">No trend data is available for this window.</div>;

  let min = Math.min(...allValues);
  let max = Math.max(...allValues);
  if (min > 0) min = 0;
  if (max === min) max = min + 1;
  const range = max - min;
  const xStep = plotWidth / Math.max(1, labels.length - 1);
  const yFor = (value: number) => chartTop + plotHeight - ((value - min) / range) * plotHeight;
  const xFor = (index: number) => chartLeft + index * xStep;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => max - range * ratio);
  const labelStride = Math.max(1, Math.ceil(labels.length / 6));
  const baseline = chartTop + plotHeight;

  return (
    <div className="v3-line-chart-wrap">
      <svg className="v3-line-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={yLabel ? `${yLabel} trend` : "Trend chart"}>
        {ticks.map((tick, index) => {
          const y = chartTop + (plotHeight / (ticks.length - 1)) * index;
          return (
            <g key={`${tick}-${index}`}>
              <line className="v3-chart-gridline" x1={chartLeft} x2={width - chartRight} y1={y} y2={y} />
              <text className="v3-chart-axis-label" x={chartLeft - 10} y={y + 4} textAnchor="end">{compact(tick)}</text>
            </g>
          );
        })}

        {labels.map((label, index) => index % labelStride === 0 || index === labels.length - 1 ? (
          <text key={`${label}-${index}`} className="v3-chart-axis-label" x={xFor(index)} y={height - 12} textAnchor={index === 0 ? "start" : index === labels.length - 1 ? "end" : "middle"}>{shortLabel(label)}</text>
        ) : null)}

        {series.map((item) => {
          const tone = item.tone ?? "info";
          const points = item.values.map((value, index) => `${xFor(index).toFixed(1)},${yFor(value).toFixed(1)}`);
          const path = points.map((point, index) => `${index === 0 ? "M" : "L"}${point}`).join(" ");
          const area = `M${xFor(0).toFixed(1)},${baseline.toFixed(1)} L${points.join(" L")} L${xFor(item.values.length - 1).toFixed(1)},${baseline.toFixed(1)} Z`;
          const lastIndex = item.values.length - 1;
          return (
            <g key={item.key} className={`v3-series v3-series-${tone}`}>
              <path className={`v3-chart-area v3-area-${tone}`} d={area} />
              <path className={`v3-chart-line v3-line-${tone}`} d={path} vectorEffect="non-scaling-stroke" />
              <circle className={`v3-chart-endpoint v3-point-${tone}`} cx={xFor(lastIndex)} cy={yFor(item.values[lastIndex])} r="4" />
            </g>
          );
        })}
      </svg>
      <div className="v3-chart-legend">
        {series.map((item) => (
          <span key={item.key}><i className={`v3-legend-dot v3-line-${item.tone ?? "info"}`} />{item.label}</span>
        ))}
      </div>
    </div>
  );
}

function compact(value: number) {
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000) return `${trim(value / 1_000_000)}m`;
  if (absolute >= 1_000) return `${trim(value / 1_000)}k`;
  return trim(value);
}

function trim(value: number) {
  return Math.abs(value) >= 100 ? Math.round(value).toLocaleString() : Number(value.toFixed(1)).toLocaleString();
}

function shortLabel(value: string) {
  const date = new Date(value);
  if (!Number.isNaN(date.getTime()) && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  return value.length > 12 ? `${value.slice(0, 11)}…` : value;
}
