import { titleCase } from "@/shared/lib/format";

export function StatusBadge({
  status,
  tone,
}: {
  status: string;
  tone?: "neutral" | "good" | "warn" | "danger" | "info";
}) {
  const normalized = status.toUpperCase();

  // Confidence and evidence-quality are backend decision inputs, not merchant-facing scores.
  // Keep the response contract intact while preventing legacy surfaces from reintroducing
  // score badges during the workspace consolidation migration.
  if (normalized.startsWith("CONFIDENCE_") || normalized.endsWith(" EVIDENCE")) return null;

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

  return <span className={`status-badge status-badge-${resolvedTone}`}>{titleCase(status)}</span>;
}
