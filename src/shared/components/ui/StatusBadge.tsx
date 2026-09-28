import { titleCase } from "@/shared/lib/format";

export type StatusTone = "neutral" | "good" | "warn" | "danger" | "info";

export function StatusBadge({
  status,
  tone,
}: {
  status: string;
  tone?: StatusTone;
}) {
  const normalized = status.toUpperCase();

  // Confidence and evidence-quality scores are internal decision inputs, not merchant-facing UI.
  // Operational mapping states such as "AUTOMATIC EVIDENCE" remain visible.
  if (
    normalized.startsWith("CONFIDENCE_") ||
    normalized === "HIGH EVIDENCE" ||
    normalized === "MEDIUM EVIDENCE" ||
    normalized === "LOW EVIDENCE"
  ) return null;

  const resolvedTone = tone ?? statusTone(normalized);

  return (
    <span
      className={`status-badge status-badge-${resolvedTone}`}
      data-status={normalized}
      data-tone={resolvedTone}
    >
      {titleCase(status)}
    </span>
  );
}

function statusTone(normalized: string): StatusTone {
  if (
    normalized.includes("FAILED") ||
    normalized.includes("CANCEL") ||
    normalized.includes("SOLD OUT") ||
    normalized === "SOLD_OUT" ||
    normalized.includes("ERROR") ||
    normalized.includes("REJECT")
  ) return "danger";

  if (
    normalized === "DEAD STOCK" ||
    normalized === "DEAD_STOCK" ||
    normalized.includes("STOCKOUT RISK") ||
    normalized.includes("STOCKOUT_RISK") ||
    normalized.includes("RUNNING") ||
    normalized.includes("PENDING") ||
    normalized.includes("DRAFT") ||
    normalized.includes("REAUTH") ||
    normalized.includes("ATTENTION")
  ) return "warn";

  if (
    normalized.includes("ACTIVE") ||
    normalized.includes("SUCCEEDED") ||
    normalized.includes("PAID") ||
    normalized.includes("ENABLE") ||
    normalized === "LIVE" ||
    normalized === "HEALTHY" ||
    normalized.includes("CONNECTED")
  ) return "good";

  if (normalized.includes("OVERSTOCK") || normalized.includes("INFO")) return "info";
  return "neutral";
}
