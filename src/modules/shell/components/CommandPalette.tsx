"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AREAS } from "../route-map";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useStoreFlag } from "@/shared/hooks/useStoreFlag";
import { useWorkspaceTheme } from "../workspace-theme";
import { can } from "@/modules/team/roles";
import { searchProducts, type ProductChoice } from "@/modules/settings/costs-products.api";
import "./command-palette.css";

/* Search and jump (Ctrl or ⌘ + K): every page, a few actions, and, on real data, the store's products. Everything is a link or a switch the merchant could already reach; nothing here changes
   data. Products are only searched on real data, by the same call the cost form uses. Arrow keys move, Enter opens, Escape closes. */
type Item = { id: string; group: "Pages" | "Actions" | "Products"; label: string; hint?: string; run: () => void };

const norm = (s: string) => s.toLowerCase();

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { store } = useSession();
  const [dataSource] = useDataSource(store?.id);
  const financeRead = useStoreFlag("canonical-finance-read");
  const { theme, toggleTheme } = useWorkspaceTheme();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [products, setProducts] = useState<ProductChoice[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const go = useCallback((href: string) => () => { onClose(); router.push(href); }, [onClose, router]);

  const returnTo = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open) { returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; return; }
    returnTo.current?.focus?.(); returnTo.current = null;
  }, [open]);
  useEffect(() => { if (open) { setQuery(""); setActive(0); setProducts([]); const t = setTimeout(() => input.current?.focus(), 0); return () => clearTimeout(t); } }, [open]);
  useEffect(() => {
    if (!open || dataSource !== "live" || !store?.id || query.trim().length < 2) { setProducts([]); return; }
    let off = false;
    const t = setTimeout(() => { searchProducts(store.id, query.trim(), 6).then((r) => { if (!off) setProducts(r); }, () => { if (!off) setProducts([]); }); }, 200);
    return () => { off = true; clearTimeout(t); };
  }, [open, query, dataSource, store?.id]);

  const items = useMemo<Item[]>(() => {
    const pages: Item[] = AREAS.flatMap((a) => [
      { id: `a-${a.id}`, group: "Pages" as const, label: a.label, run: go(a.href) },
      ...(a.children ?? []).filter((c) => (!c.flag || financeRead) && (!c.liveOnly || dataSource === "live")).map((c) => ({ id: `c-${c.href}`, group: "Pages" as const, label: c.label, hint: a.label, run: go(c.href) })),
    ]);
    const actions: Item[] = [
      { id: "x-theme", group: "Actions", label: theme === "dark" ? "Switch to light mode" : "Switch to dark mode", run: () => { onClose(); toggleTheme(); } },
      ...(can(store?.role, "viewMoney") ? [{ id: "x-memory", group: "Actions" as const, label: "Open Memory", hint: "Brain", run: go("/app/brain?tab=memory") }] : []),
    ];
    const q = norm(query.trim());
    const match = (i: Item) => !q || norm(`${i.label} ${i.hint ?? ""}`).includes(q);
    const rank = (i: Item) => (norm(i.label).startsWith(q) ? 0 : 1);
    const found = [...pages, ...actions].filter(match).sort((a, b) => rank(a) - rank(b));
    const prods: Item[] = products.map((p) => ({ id: `p-${p.id}`, group: "Products" as const, label: p.title, hint: "Product", run: go(`/app/business?tab=products&productId=${encodeURIComponent(p.id)}`) }));
    return [...found.slice(0, 12), ...prods];
  }, [query, products, theme, toggleTheme, go, onClose, financeRead, dataSource, store?.role]);

  useEffect(() => { setActive(0); }, [query]);
  // Escape closes it wherever focus is, including before the box has taken focus.
  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } };
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [open, onClose]);
  if (!open) return null;
  const move = (d: number) => setActive((i) => (items.length ? (i + d + items.length) % items.length : 0));
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter") { e.preventDefault(); items[active]?.run(); }
    else if (e.key === "Tab") { e.preventDefault(); input.current?.focus(); }
  };
  const groups = (["Pages", "Actions", "Products"] as const).map((g) => ({ g, rows: items.map((it, idx) => ({ it, idx })).filter((r) => r.it.group === g) })).filter((x) => x.rows.length);
  return (
    <div className="mx-cmdk-root" data-testid="command-palette">
      <button type="button" className="mx-cmdk-backdrop" aria-label="Close search" onClick={onClose} tabIndex={-1} />
      <div className="mx-cmdk" role="dialog" aria-modal="true" aria-label="Search and jump" onKeyDown={onKey}>
        <input ref={input} className="mx-cmdk-input" role="combobox" aria-expanded="true" aria-controls={listId} aria-activedescendant={items[active] ? `${listId}-${items[active]!.id}` : undefined} aria-label="Search pages, actions and products" placeholder="Search pages, actions and products" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        <div id={listId} role="listbox" aria-label="Results" className="mx-cmdk-list">
          {items.length === 0 ? <p className="mx-cmdk-empty">Nothing matches &ldquo;{query}&rdquo;.</p> : groups.map(({ g, rows }) => (
            <div key={g} role="group" aria-label={g}>
              <div className="mx-cmdk-group" aria-hidden="true">{g}</div>
              {rows.map(({ it, idx }) => (
                <div key={it.id} id={`${listId}-${it.id}`} role="option" aria-selected={idx === active} data-active={idx === active || undefined} className="mx-cmdk-item" onMouseMove={() => setActive(idx)} onClick={() => it.run()}>
                  <span>{it.label}</span>{it.hint ? <span className="mx-cmdk-hint">{it.hint}</span> : null}
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="mx-cmdk-foot"><kbd>↑</kbd><kbd>↓</kbd> to move <kbd>Enter</kbd> to open <kbd>Esc</kbd> to close</p>
      </div>
    </div>
  );
}
