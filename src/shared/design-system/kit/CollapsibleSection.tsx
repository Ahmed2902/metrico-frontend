"use client";

import { useEffect, useId, useState, type ReactNode } from "react";

const KEY = (id: string) => `metrico:section:${id}`;

/* A page section that can be collapsed. The lower sections (from the fourth on) start collapsed on a phone, and any section can be collapsed on a desktop.
   The choice is remembered per section, so a merchant who opens one finds it open next time. */
export function CollapsibleSection({ id, title, index, defaultOpen, lazy, children }: { id: string; title: string; /** Position on the page, from 0. Sections after the third start collapsed on a phone. */ index: number; /** Overrides where the section starts when nothing is remembered: false for a section that always starts collapsed. */ defaultOpen?: boolean; /** Its content, and what it reads, starts the first time it is opened. */ lazy?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen ?? true);
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  const body = useId();
  useEffect(() => {
    let saved: string | null = null;
    try { saved = window.localStorage.getItem(KEY(id)); } catch { /* storage blocked: use the default */ }
    if (saved === "open" || saved === "closed") { setOpen(saved === "open"); return; }
    setOpen(defaultOpen ?? !(index >= 3 && window.matchMedia("(max-width: 640px)").matches));
  }, [id, index, defaultOpen]);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try { window.localStorage.setItem(KEY(id), next ? "open" : "closed"); } catch { /* the choice just is not remembered */ }
  };
  return (
    <section className="mx-collapsible" data-open={open || undefined} aria-labelledby={`${body}-title`}>
      <h2 id={`${body}-title`} className="mx-collapsible-title">
        <button type="button" aria-expanded={open} aria-controls={body} onClick={toggle}>
          <span>{title}</span><span className="mx-collapsible-icon" aria-hidden="true">{open ? "−" : "+"}</span>
        </button>
      </h2>
      <div id={body} className="mx-collapsible-body" data-open={open || undefined} inert={!open}><div className="mx-collapsible-inner">{lazy && !opened ? null : children}</div></div>
    </section>
  );
}
