import { titleCase } from "@/shared/lib/format";

export function StatusBadge({
  status,
  tone,
}: {
  status: string;
  tone?: "neutral" | "good" | "warn" | "danger" | "info";
}) {
  const normalized = status.toUpperCase();

  // Confidence and evidence-quality scores are backend decision inputs, not merchant-facing badges.
  // Preserve semantic mapping states such as "AUTOMATIC EVIDENCE".
  if (
    normalized.startsWith("CONFIDENCE_") ||
    normalized === "HIGH EVIDENCE" ||
    normalized === "MEDIUM EVIDENCE" ||
    normalized === "LOW EVIDENCE"
  ) return null;

  const resolvedTone =
    tone ??
    (normalized.includes("ACTIVE") ||
    normalized.includes("SUCCEEDED") ||
    normalized.includes("PAID") ||
    normalized.includes("ENABLE") ||
    normalized === "LIVE"
      ? "good"
      : normalized.includes("FAILED") ||
          normalized.includes("CANCEL") ||
          normalized.includes("OUT") ||
          normalized.includes("ERROR")
        ? "danger"
        : normalized.includes("RUNNING") ||
            normalized.includes("PENDING") ||
            normalized.includes("DRAFT") ||
            normalized.includes("REAUTH")
          ? "warn"
          : "neutral");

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
