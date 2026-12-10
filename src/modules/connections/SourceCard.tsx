"use client";

import Image from "next/image";
import { useId, type ReactNode } from "react";
import { Badge, ChannelMark } from "@/shared/design-system";
import "./source-card.css";

export type SourceBadge = { label: string; tone: "success" | "warning" | "danger" | "info" | "neutral" };

/* One card for every data source in Connections: its logo and name, one line on what Metrico reads from it, its status badges and when it last synced, then the
   one thing to do next, and a collapsible details area for everything else. Nothing here decides what is true: the status, badges and times come from the caller. */
export function SourceCard({ id, testId, ariaLabel, logo, syncLabel = "Last synced", channel, name, reads, badges, lastSynced, children, detailsLabel, details }: {
  id?: string;
  /** Keeps a region name that links and specs already use. Defaults to the heading. */
  ariaLabel?: string;
  /** A brand logo under /public. Without one the channel mark is shown. */
  logo?: string;
  testId?: string;
  channel: string;
  name: string;
  /** One line: what Metrico reads from this source. */
  reads: string;
  badges: SourceBadge[];
  /** "Last synced", or "Last activity" for a source that reports events instead of syncing. */
  syncLabel?: string;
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
    <section className="mx-source-card" id={id} aria-label={ariaLabel} aria-labelledby={ariaLabel ? undefined : title} data-testid={testId}>
      <header className="mx-source-head">
        {logo ? <span className="mx-source-logo" aria-hidden="true"><Image src={logo} width={22} height={22} alt="" /></span> : <ChannelMark channel={channel} size={36} />}
        <div className="mx-source-id">
          <h2 id={title}>{name}</h2>
          <p>{reads}</p>
        </div>
        <span className="mx-source-badges">{badges.map((b) => <Badge key={b.label} tone={b.tone}>{b.label}</Badge>)}</span>
      </header>
      {lastSynced !== undefined ? <p className="mx-source-sync">{syncLabel}: <strong>{lastSynced ?? "Not synced yet"}</strong></p> : null}
      {children ? <div className="mx-source-body">{children}</div> : null}
      {details ? <details className="mx-source-details"><summary>{detailsLabel ?? "Details"}</summary><div className="mx-source-details-body">{details}</div></details> : null}
    </section>
  );
}
