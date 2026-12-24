"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { storeToday } from "@/shared/lib/store-time";

/** One read with its states. The last answer stays on screen while a newer one loads. `missing`: a server that does not have the feature, so nothing is drawn; once it has answered, a 404 is an error like any other. */
export function useRead<T>(load: () => Promise<T>, version: number, fallback: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Which question the answer on screen belongs to, so "busy" is already true in the render that asks a new one.
  const [done, setDone] = useState<{ load: unknown; version: number; attempt: number } | null>(null);
  const answered = useRef(false);
  useEffect(() => {
    let off = false;
    const finish = (d: T | null, e: string | null) => { setData(d); setError(e); setDone({ load, version, attempt }); };
    load().then((d) => { if (!off) { answered.current = true; finish(d, null); } }, (e: unknown) => {
      if (off) return;
      const { status, code } = (e ?? {}) as { status?: number; code?: string };
      const gone = status === 404 || code === "DEMO_RESPONSE_REQUIRED";
      if (gone && !answered.current) setMissing(true);
      finish(null, !gone && e instanceof Error ? e.message : fallback);
    });
    return () => { off = true; };
  }, [load, version, attempt, fallback]);
  const retry = useCallback(() => { setError(null); setAttempt((n) => n + 1); }, []);
  /** Puts what a write returned on screen at once. Bump `version` with it, so an older answer still on its way is dropped. */
  const update = useCallback((change: (d: T) => T) => setData((d) => (d === null ? d : change(d))), []);
  return { data, error, missing, busy: done?.load !== load || done.version !== version || done.attempt !== attempt, retry, update };
}

/** The store's day, still right on a page left open past midnight. */
export function useToday(timeZone: string) {
  const [today, setToday] = useState(() => storeToday(timeZone));
  useEffect(() => {
    const tick = () => setToday(storeToday(timeZone));
    tick();
    const t = window.setInterval(tick, 30_000);
    return () => window.clearInterval(t);
  }, [timeZone]);
  return today;
}

/** While `on`, everything on the page outside `ref` cannot be reached by keyboard, pointer or screen reader. Undone before the drawer gives focus back. */
export function useOnlyThis(ref: RefObject<HTMLElement | null>, on: boolean) {
  useLayoutEffect(() => {
    if (!on || !ref.current) return;
    const path: HTMLElement[] = [];
    for (let n: HTMLElement | null = ref.current; n && n !== document.body; n = n.parentElement) path.push(n);
    const shut = new Set<Element>();
    const apply = () => path.forEach((n) => { for (const s of n.parentElement?.children ?? []) if (s !== n && !s.hasAttribute("inert")) { s.setAttribute("inert", ""); shut.add(s); } });
    apply();
    // A part of the page that finishes loading behind the drawer is closed off too.
    const watch = new MutationObserver(apply);
    path.forEach((n) => { if (n.parentElement) watch.observe(n.parentElement, { childList: true }); });
    return () => { watch.disconnect(); shut.forEach((s) => s.removeAttribute("inert")); };
  }, [ref, on]);
}
