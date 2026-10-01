"use client";

import type { UnifiedEvidenceRow, UnifiedProvider } from "@/modules/analytics/unified-analytics.types";

export type HomeFreshnessItem = {
  label: string;
  syncedAt: string | null;
};

export function HomeFreshness({ items }: { items: HomeFreshnessItem[] }) {
  const known = items.filter((item) => item.syncedAt);
  const freshest = known
    .map((item) => item.syncedAt!)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] ?? null;

  return (
    <details className="group relative">
      <summary className="min-h-10 cursor-pointer list-none rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 text-[12px] font-medium text-[var(--ui-text-muted)] transition-colors hover:border-[var(--ui-border-strong)] hover:text-[var(--ui-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent)] [&::-webkit-details-marker]:hidden">
        <span className="inline-flex min-h-10 items-center gap-2">
          <i className="h-1.5 w-1.5 rounded-full bg-[var(--ui-success)]" aria-hidden="true" />
          {freshest ? `Updated ${relativeTime(freshest)}` : "Sync details"}
          <span className="text-[11px] transition-transform group-open:rotate-180" aria-hidden="true">▾</span>
        </span>
      </summary>
      <div className="absolute right-0 top-[calc(100%+6px)] z-50 w-[292px] rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface-raised)] p-2 shadow-[var(--ui-shadow-md)]">
        <div className="px-2 pb-1 pt-1 text-[11px] font-semibold text-[var(--ui-text-faint)]">Data freshness</div>
        {items.map((item) => (
          <div className="flex min-h-10 items-center justify-between gap-4 rounded-lg px-2 py-2 hover:bg-[var(--ui-hover)]" key={item.label}>
            <span className="text-[12px] font-medium text-[var(--ui-text-secondary)]">{item.label}</span>
            <span className="text-right text-[11px] text-[var(--ui-text-muted)]">{item.syncedAt ? relativeTime(item.syncedAt) : "Unavailable"}</span>
          </div>
        ))}
      </div>
    </details>
  );
}

export function paidFreshnessItems(rows: Array<UnifiedEvidenceRow & { provider: UnifiedProvider }>) {
  return rows.map((row) => ({
    label: providerLabel(row.provider),
    syncedAt: row.current.latestSyncedAt ?? null,
  }));
}

function relativeTime(value: string) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "unknown";
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const absolute = Math.abs(seconds);
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (absolute < 60) return formatter.format(seconds, "second");
  const minutes = Math.round(seconds / 60);
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  const days = Math.round(hours / 24);
  return formatter.format(days, "day");
}

function providerLabel(provider: UnifiedProvider) {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}
