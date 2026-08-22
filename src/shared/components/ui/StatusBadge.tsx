import { titleCase } from "@/shared/lib/format";

export function StatusBadge({
  status,
  tone,
}: {
  status: string;
  tone?: "neutral" | "good" | "warn" | "danger" | "info";
}) {
  const normalized = status.toUpperCase();
  const resolvedTone =
    tone ??
    (normalized.includes("ACTIVE") || normalized.includes("SUCCEEDED") || normalized.includes("PAID")
      ? "good"
      : normalized.includes("FAILED") || normalized.includes("CANCEL") || normalized.includes("OUT")
        ? "danger"
        : normalized.includes("RUNNING") || normalized.includes("PENDING") || normalized.includes("DRAFT")
          ? "warn"
          : "neutral");

  return <span className={`status-badge status-badge-${resolvedTone}`}>{titleCase(status)}</span>;
}
