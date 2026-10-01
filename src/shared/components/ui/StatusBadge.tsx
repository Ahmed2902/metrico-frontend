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
  // Resolve explicit negative/offline states before positive substring matches. Without this,
  // INACTIVE would match ACTIVE and NOT CONNECTED would match CONNECTED.
  if (
    normalized === "INACTIVE" ||
    normalized === "DISCONNECTED" ||
    normalized === "NOT CONNECTED" ||
    normalized === "NOT_CONNECTED" ||
    normalized === "NOT INSTALLED" ||
    normalized === "NOT_INSTALLED" ||
    normalized === "DISABLED" ||
    normalized === "UNAVAILABLE" ||
    normalized === "UNTRACKED" ||
    normalized === "UNKNOWN" ||
    normalized === "PAUSED" ||
    normalized === "ARCHIVED"
  ) return "neutral";

  if (
    normalized.includes("FAILED") ||
    normalized.includes("CANCEL") ||
    normalized.includes("SOLD OUT") ||
    normalized === "SOLD_OUT" ||
    normalized.includes("ERROR") ||
    normalized.includes("REJECT") ||
    normalized === "BLOCKED"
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
    normalized.includes("ATTENTION") ||
    normalized === "WARNING"
  ) return "warn";

  if (
    normalized === "ACTIVE" ||
    normalized === "SUCCEEDED" ||
    normalized === "PAID" ||
    normalized === "ENABLED" ||
    normalized === "LIVE" ||
    normalized === "HEALTHY" ||
    normalized === "CONNECTED" ||
    normalized === "CONFIRMED" ||
    normalized === "MERCHANT CONFIRMED"
  ) return "good";

  if (normalized.includes("OVERSTOCK") || normalized.includes("INFO") || normalized === "OBSERVED") return "info";
  return "neutral";
}
