import { formatMoney, formatNumber } from "@/shared/lib/format";

export function formatRatio(value: number | null | undefined, digits = 2) {
  return value == null || !Number.isFinite(value) ? "—" : `${value.toFixed(digits)}×`;
}

export function formatPercent(value: number | null | undefined, digits = 1) {
  return value == null || !Number.isFinite(value) ? "—" : `${(value * 100).toFixed(digits)}%`;
}

export function formatChange(value: number | null | undefined, digits = 1) {
  if (value == null || !Number.isFinite(value)) return "—";
  const percent = value * 100;
  const sign = percent > 0 ? "+" : "";
  return `${sign}${percent.toFixed(digits)}%`;
}

export function changeTone(value: number | null | undefined, positiveIsGood = true) {
  if (value == null || Math.abs(value) < 0.0001) return "neutral" as const;
  const good = positiveIsGood ? value > 0 : value < 0;
  return good ? "good" as const : "danger" as const;
}

export function formatAnalyticsValue(
  value: number | null | undefined,
  kind: "number" | "money" | "percent" | "ratio",
  currency?: string | null,
) {
  if (value == null) return "—";
  if (kind === "money") return formatMoney(value, currency);
  if (kind === "percent") return formatPercent(value);
  if (kind === "ratio") return formatRatio(value);
  return formatNumber(value);
}
