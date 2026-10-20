"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { launchFeatures } from "@/shared/config/features";
import styles from "../tracking-workspace.module.css";

export function TrackingNavigation({ current }: { current: "connections" | "events" | "testing" }) {
  const { store } = useSession();
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const links = [
    { key: "connections", href: "/app/integrations", label: "Connections" },
    { key: "events", href: "/app/events", label: "Events" },
    ...(launchFeatures.reviewTesting && canManage ? [{ key: "testing", href: "/app/testing", label: "Testing" }] : []),
  ];
  return <nav className={styles.navigation} aria-label="Tracking pages">{links.map(link =>
    <Link key={link.key} href={link.href} aria-current={current === link.key ? "page" : undefined}>{link.label}</Link>,
  )}<Link className="secondary-button" href="/app/events?source=make">Make CAPI deliveries</Link></nav>;
}

export function MerchantAction({ title, steps, after, children, optional = false }: {
  title: string; steps: string[]; after: string; children?: ReactNode; optional?: boolean;
}) {
  return <aside className={styles.action} aria-label={optional ? "Optional setup step" : "Action required"}>
    <span className={styles.eyebrow}>{optional ? "Optional · Your action" : "Your action"}</span>
    <strong>{title}</strong>
    <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol>
    <p className={styles.expectation}><strong>Afterward:</strong> {after}</p>
    {children ? <div className={styles.actions}>{children}</div> : null}
  </aside>;
}

export function TrackingDisclosure({ title, children, id, initialOpen = false }: {
  title: string; children: ReactNode; id?: string; initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  return <details id={id} className={styles.disclosure} open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{title}</summary>
    {open ? <div className={styles.disclosureBody}>{children}</div> : null}
  </details>;
}
