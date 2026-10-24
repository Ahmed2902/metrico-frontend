"use client";
import type { ReactNode } from "react";
import styles from "../tracking-workspace.module.css";
export function TrackingNavigation(_props: {
  current: "connections" | "events" | "testing";
}) {
  void _props;
  return null;
}
export function MerchantAction({
  title,
  steps,
  after,
  children,
  optional = false,
}: {
  title: string;
  steps: string[];
  after: string;
  children?: ReactNode;
  optional?: boolean;
}) {
  return (
    <aside
      className={styles.action}
      aria-label={optional ? "Optional setup step" : "Action required"}
    >
      <strong>{title}</strong>
      <ol>
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {after ? <p>{after}</p> : null}
      {children ? <div className={styles.actions}>{children}</div> : null}
    </aside>
  );
}
export function TrackingDisclosure({
  title,
  children,
  id,
}: {
  title: string;
  children: ReactNode;
  id?: string;
  initialOpen?: boolean;
}) {
  return (
    <section id={id} className={styles.disclosure}>
      <h3>{title}</h3>
      <div className={styles.disclosureBody}>{children}</div>
    </section>
  );
}
