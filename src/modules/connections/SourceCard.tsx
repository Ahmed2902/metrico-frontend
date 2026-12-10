"use client";

import { useId, type ReactNode } from "react";
import { Badge, ChannelMark } from "@/shared/design-system";
import "./source-card.css";

export type SourceBadge = { label: string; tone: "success" | "warning" | "danger" | "info" | "neutral" };

/* One card for every data source in Connections: its logo and name, one line on what Metrico reads from it, its status badges and when it last synced, then the
   one thing to do next, and a collapsible details area for everything else. Nothing here decides what is true: the status, badges and times come from the caller. */
export function SourceCard({ id, testId, channel, name, reads, badges, lastSynced, children, detailsLabel, details }: {
  id?: string;
  testId?: string;
  channel: string;
  name: string;
  /** One line: what Metrico reads from this source. */
  reads: string;
  badges: SourceBadge[];
  /** When it last synced, as words. Omit for a source that has not connected. */
  lastSynced?: string | null;
  /** The main area: the next thing to do, and what is happening now. */
  children?: ReactNode;
  detailsLabel?: string;
  /** Secondary information, collapsed until asked for. */
  details?: ReactNode;
}) {
  const title = useId();
  return (
    <section className="mx-source-card" id={id} aria-labelledby={title} data-testid={testId}>
      <header className="mx-source-head">
        <ChannelMark channel={channel} size={36} />
        <div className="mx-source-id">
          <h2 id={title}>{name}</h2>
          <p>{reads}</p>
        </div>
        <span className="mx-source-badges">{badges.map((b) => <Badge key={b.label} tone={b.tone}>{b.label}</Badge>)}</span>
      </header>
      {lastSynced !== undefined ? <p className="mx-source-sync">Last synced: <strong>{lastSynced ?? "Not synced yet"}</strong></p> : null}
      {children ? <div className="mx-source-body">{children}</div> : null}
      {details ? <details className="mx-source-details"><summary>{detailsLabel ?? "Details"}</summary><div className="mx-source-details-body">{details}</div></details> : null}
    </section>
  );
}
