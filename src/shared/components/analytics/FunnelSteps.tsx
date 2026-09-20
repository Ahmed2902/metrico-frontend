export function FunnelSteps({
  steps,
}: {
  steps: Array<{ label: string; value: number; rate?: number | null }>;
}) {
  if (!steps.length) return <div className="v3-chart-empty">No funnel data is available.</div>;
  const max = Math.max(...steps.map((step) => Math.max(0, step.value)), 1);

  return (
    <div className="v3-funnel">
      {steps.map((step, index) => {
        const width = Math.max(12, (Math.max(0, step.value) / max) * 100);
        const derivedRate = step.rate ?? (index === 0 ? 1 : steps[0].value > 0 ? step.value / steps[0].value : null);
        return (
          <div className="v3-funnel-step" key={step.label}>
            <div className="v3-funnel-meta">
              <span>{step.label}</span>
              <strong>{step.value.toLocaleString()}</strong>
              <small>{derivedRate == null ? "—" : `${(derivedRate * 100).toFixed(derivedRate >= 0.1 ? 1 : 2)}%`}</small>
            </div>
            <div className="v3-funnel-track"><i style={{ width: `${width}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
}
