"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";

/** Store switcher on /v1/stores + SessionProvider. Production identity comes from the Shopify session,
 *  so with one store the menu simply shows it; with several, selectStore chooses. */
export function StoreSwitcher({ active }: { active: boolean }) {
  const { store, stores, selectStore } = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => { if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div className="mx-store-switcher" ref={ref}>
      <button type="button" className="mx-store-trigger" aria-haspopup="listbox" aria-expanded={open} aria-label="Switch store" onClick={() => setOpen((v) => !v)}>
        <i className={active ? "stride-v2-health-dot active" : "stride-v2-health-dot"} aria-hidden="true" />
        <span>{store?.name ?? "Metrico workspace"}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open ? (
        <ul className="mx-store-menu" role="listbox" aria-label="Stores">
          {stores.map((item) => (
            <li key={item.id} role="option" aria-selected={item.id === store?.id}>
              <button type="button" onClick={() => { selectStore(item.id); setOpen(false); }}>
                <strong>{item.name}</strong>
                <small>{item.myshopifyDomain} · {item.currencyCode}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
