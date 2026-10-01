export function FunnelSteps({
  steps,
}: {
  steps: Array<{ label: string; value: number; rate?: number | null }>;
}) {
  if (!steps.length) return <div className="v3-chart-empty">No funnel data is available.</div>;
  const safeValues = steps.map((step) => Number.isFinite(step.value) ? Math.max(0, step.value) : 0);
  const max = Math.max(...safeValues, 1);
  const firstValue = safeValues[0] ?? 0;

  return (
    <div className="v3-funnel">
      {steps.map((step, index) => {
        const safeValue = safeValues[index] ?? 0;
        const width = safeValue <= 0 ? 0 : Math.max(4, (safeValue / max) * 100);
        const explicitRate = step.rate != null && Number.isFinite(step.rate) ? step.rate : null;
        const derivedRate = explicitRate ?? (index === 0 ? 1 : firstValue > 0 ? safeValue / firstValue : null);
        return (
          <div className="v3-funnel-step" key={step.label}>
            <div className="v3-funnel-meta">
              <span>{step.label}</span>
              <strong>{Number.isFinite(step.value) ? step.value.toLocaleString() : "—"}</strong>
              <small>{derivedRate == null ? "—" : `${(derivedRate * 100).toFixed(Math.abs(derivedRate) >= 0.1 ? 1 : 2)}%`}</small>
            </div>
            <div className="v3-funnel-track" aria-hidden="true"><i style={{ width: `${width}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
}
