import { formatPercent } from "@/modules/analytics/analytics.formatters";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import type { CreativeVideoRetention, CreativeVideoRetentionStage } from "../ads-analytics.types";

export function CreativeRetentionSummary({ entityIsVideo, retention }: { entityIsVideo: boolean; retention: CreativeVideoRetention | null }) {
  if (!entityIsVideo || retention?.status === "NOT_VIDEO") {
    return <div className="mt-4 rounded-xl border border-[var(--v3-border)] p-3 text-sm"><strong>Video retention</strong><span className="mt-1 block opacity-60">Not applicable to this creative format.</span></div>;
  }
  if (!retention) {
    return <div className="mt-4 rounded-xl border border-[var(--v3-border)] p-3 text-sm"><strong>Video retention</strong><span className="mt-1 block opacity-60">Retention evidence unavailable until Meta video analytics are refreshed.</span></div>;
  }
  const current = retention.current;
  return (
    <div className="mt-4 rounded-xl border border-[var(--v3-border)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">Video retention</strong><StatusBadge status={retention.status} tone={retentionStatusTone(retention.status)} /></div>
      {current ? <div className="mt-3 grid grid-cols-3 gap-2 text-sm"><div><span className="block text-xs opacity-55">25% reached</span><strong>{formatPercent(current.rates.to25)}</strong></div><div><span className="block text-xs opacity-55">Completion</span><strong>{formatPercent(current.rates.completion)}</strong></div><div><span className="block text-xs opacity-55">Largest loss</span><strong>{retention.status === "READY" && current.largestDropStage ? retentionStageLabel(current.largestDropStage) : "No diagnosis"}</strong></div></div> : <p className="mt-2 text-sm opacity-60">No Meta video-retention metrics were returned in the current window.</p>}
      <p className="mt-2 text-xs opacity-55">Observed Meta checkpoints, not semantic hook/body analysis.</p>
    </div>
  );
}

function retentionStageLabel(stage: CreativeVideoRetentionStage) {
  if (stage === "START_TO_25") return "Start–25%";
  if (stage === "P25_TO_50") return "25–50%";
  if (stage === "P50_TO_75") return "50–75%";
  if (stage === "P75_TO_95") return "75–95%";
  return "95–100%";
}

function retentionStatusTone(status: CreativeVideoRetention["status"]) {
  if (status === "READY") return "good" as const;
  if (status === "INCONSISTENT_PROVIDER_DATA") return "danger" as const;
  return "warn" as const;
}

