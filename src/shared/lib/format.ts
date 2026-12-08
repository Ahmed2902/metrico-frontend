import { guardMoney } from "./money-access";
function formatMoneyRaw(
  amount: string | number | null | undefined,
  currency: string | null | undefined,
) {
  if (amount == null) return "—";
  const value = Number(amount);
  if (!Number.isFinite(value)) return "—";
  if (!currency) return value.toLocaleString();
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString()}`;
  }
}

export function formatNumber(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toLocaleString();
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function relativeTime(value: string | Date | null | undefined) {
  if (!value) return "Never";
  const date = value instanceof Date ? value : new Date(value);
  const timestamp = date.getTime();
  if (Number.isNaN(timestamp)) return "Never";

  const diff = Date.now() - timestamp;
  const future = diff < 0;
  const absolute = Math.abs(diff);
  if (absolute < 60_000) return future ? "In a moment" : "Just now";
  if (absolute < 3_600_000) {
    const minutes = Math.floor(absolute / 60_000);
    return future ? `In ${minutes}m` : `${minutes}m ago`;
  }
  if (absolute < 86_400_000) {
    const hours = Math.floor(absolute / 3_600_000);
    return future ? `In ${hours}h` : `${hours}h ago`;
  }
  const days = Math.floor(absolute / 86_400_000);
  if (days < 14) return future ? `In ${days}d` : `${days}d ago`;
  return formatDate(date);
}

export function titleCase(value: string | null | undefined) {
  if (!value) return "—";
  return value
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

/** A money amount, or "Not available for your role" when the viewer's role may not see money. */
export const formatMoney = guardMoney(formatMoneyRaw);
