import { formatNumber } from "@/shared/lib/format";
export type MerchantChartPoint = { label: string; value: number };
const colors = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];
export function MerchantBars({
  title,
  note,
  points,
  format = formatNumber,
}: {
  title: string;
  note: string;
  points: MerchantChartPoint[];
  format?: (value: number) => string;
}) {
  const max = Math.max(1, ...points.map((point) => point.value));
  return (
    <section className="merchant-chart" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <p>{note}</p>
      </header>
      {points.length ? (
        <div className="merchant-bars">
          {points.map((point, index) => (
            <div key={`${point.label}:${index}`}>
              <div>
                <span>{point.label}</span>
                <strong>{format(point.value)}</strong>
              </div>
              <div className="merchant-bar-track">
                <i
                  style={{
                    background: colors[index % colors.length],
                    width: `${Math.max(0, (point.value / max) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p>No observations in this view yet.</p>
      )}
    </section>
  );
}
export function MerchantDonut({
  title,
  note,
  points,
  unit = "orders",
}: {
  title: string;
  note: string;
  points: MerchantChartPoint[];
  unit?: string;
}) {
  const total = points.reduce(
    (sum, point) => sum + Math.max(0, point.value),
    0,
  );
  let offset = 0;
  return (
    <section className="merchant-chart" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <p>{note}</p>
      </header>
      <div className="merchant-donut-layout">
        <svg
          viewBox="0 0 160 160"
          role="img"
          aria-label={`${title}: ${points.map((point) => `${point.label} ${formatNumber(point.value)}`).join(", ")}`}
        >
          <circle
            cx="80"
            cy="80"
            r="58"
            fill="none"
            stroke="var(--ui-border)"
            strokeWidth="19"
          />
          {total
            ? points.map((point, index) => {
                const share = (Math.max(0, point.value) / total) * 100;
                const start = offset;
                offset += share;
                return (
                  <circle
                    key={point.label}
                    cx="80"
                    cy="80"
                    r="58"
                    fill="none"
                    pathLength="100"
                    stroke={colors[index % colors.length]}
                    strokeWidth="19"
                    strokeDasharray={`${share} ${100 - share}`}
                    strokeDashoffset={-start}
                    transform="rotate(-90 80 80)"
                  />
                );
              })
            : null}
          <text
            x="80"
            y="79"
            textAnchor="middle"
            fill="currentColor"
            fontSize="23"
            fontWeight="650"
          >
            {formatNumber(total)}
          </text>
          <text
            x="80"
            y="100"
            textAnchor="middle"
            fill="currentColor"
            fontSize="10"
          >
            {unit}
          </text>
        </svg>
        <ul>
          {points.map((point, index) => (
            <li key={point.label}>
              <i style={{ background: colors[index % colors.length] }} />
              <span>{point.label}</span>
              <strong>{formatNumber(point.value)}</strong>
              <small>
                {total ? `${Math.round((point.value / total) * 100)}%` : "—"}
              </small>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
