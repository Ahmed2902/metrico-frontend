export function trafficName(source: string) {
  return (
    {
      TIKTOK: "TikTok",
      DIRECT: "Direct",
      REFERRER: "Referring site",
      UTM: "Campaign link",
      UNKNOWN: "Unknown",
    }[source as "TIKTOK"] ?? "Other source"
  );
}
export function visitDuration(start: string, end: string) {
  const seconds = Math.max(
    0,
    Math.round((Date.parse(end) - Date.parse(start)) / 1000),
  );
  return Number.isFinite(seconds)
    ? seconds < 60
      ? `${seconds}s`
      : `${Math.floor(seconds / 60)}m ${seconds % 60}s`
    : "—";
}
export function visitPath(value: string | null | undefined) {
  if (!value) return "—";
  try {
    return new URL(value).pathname;
  } catch {
    return value.slice(0, 100);
  }
}
