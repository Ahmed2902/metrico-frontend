"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { ResetEmbed, useEmbed } from "./embed";
import { useCurrentInView } from "../hooks/useCurrentInView";
export type TabItem = { id: string; label: string; content: ReactNode };

export function Tabs({ tabs, initial, active: controlled, onChange }: { tabs: TabItem[]; initial?: string; /** Controlled active tab, for tabs kept in the URL. */ active?: string; onChange?: (id: string) => void }) {
  const [internal, setInternal] = useState(initial ?? tabs[0]?.id);
  const active = controlled ?? internal;
  const setActive = (id: string) => { setInternal(id); onChange?.(id); };
  const base = useId();
  const embed = useEmbed();
  const strip = useCurrentInView<HTMLDivElement>(active);
  const onKey = (event: React.KeyboardEvent, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    // Logical order: ArrowRight/ArrowLeft follow reading direction via dir on the tablist.
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const step = (event.key === "ArrowRight") !== rtl ? 1 : -1;
    const next = tabs[(index + step + tabs.length) % tabs.length];
    setActive(next.id);
    document.getElementById(`${base}-tab-${next.id}`)?.focus();
  };
  if (embed && embed.pin === "all") {
    // One page: every tab's content, one after the other, each under its own heading and anchor.
    return <ResetEmbed><div className="mx-stack">{tabs.map((t) => <section key={t.id} id={`products-${t.id}`} aria-label={t.label} className="mx-stack"><h2 className="mx-section-title" style={{ margin: 0 }}>{t.label}</h2>{t.content}</section>)}</div></ResetEmbed>;
  }
  if (embed) {
    const pinned = tabs.find((t) => t.id === embed.pin) ?? tabs[0];
    return <ResetEmbed>{pinned?.content}</ResetEmbed>;
  }
  return (
    <div className="mx-tabs">
      <div ref={strip} className="mx-tablist" role="tablist">
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            id={`${base}-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            aria-controls={`${base}-panel-${tab.id}`}
            tabIndex={active === tab.id ? 0 : -1}
            className="mx-tab"
            onClick={() => setActive(tab.id)}
            onKeyDown={(event) => onKey(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div key={tab.id} id={`${base}-panel-${tab.id}`} role="tabpanel" aria-labelledby={`${base}-tab-${tab.id}`} hidden={active !== tab.id} className="mx-tabpanel">
          {active === tab.id ? tab.content : null}
        </div>
      ))}
    </div>
  );
}

export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); previous?.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="mx-drawer-root">
      <button type="button" className="mx-drawer-backdrop" aria-label="Close panel" onClick={onClose} />
      <div ref={ref} className="mx-drawer" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="mx-drawer-header">
          <h2 id={titleId}>{title}</h2>
          <div className="mx-row" style={{ gap: "var(--mx-space-2)", flexWrap: "nowrap" }}>
            <button type="button" className="mx-button mx-button-ghost" onClick={onClose}>Close</button>
          </div>
        </div>
        <div className="mx-drawer-body">{children}</div>
      </div>
    </div>
  );
}

export function DrawerDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="mx-button mx-button-secondary" onClick={() => setOpen(true)}>Open drawer</button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Order details">
        <p>Drawers hold record details without leaving the page.</p>
      </Drawer>
    </>
  );
}
