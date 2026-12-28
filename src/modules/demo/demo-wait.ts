/* A demo store is built on the server the first time someone opens it, and again after a while. That can take up to a minute, so a demo read that is slow is said on screen. */
export const SLOW_AFTER_MS = 4000;
const slow = new Set<symbol>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const subscribeDemoWait = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const demoIsSlow = () => slow.size > 0;

/** Follows one demo read until it is answered or fails. */
export function watchDemoRead<T>(read: Promise<T>): Promise<T> {
  if (typeof window === "undefined") return read;
  const id = Symbol("demo read"), timer = setTimeout(() => { slow.add(id); emit(); }, SLOW_AFTER_MS);
  return read.finally(() => { clearTimeout(timer); if (slow.delete(id)) emit(); });
}
