import { useEffect, useRef } from "react";

/** A tab strip can be wider than a phone: the open tab is brought into view when it changes. Only the strip moves, never the page. */
export function useCurrentInView<T extends HTMLElement>(current: string | undefined) {
  const strip = useRef<T>(null);
  useEffect(() => {
    const el = strip.current, tab = el?.querySelector<HTMLElement>("[aria-current='page'], [aria-selected='true']");
    if (el && tab && el.scrollWidth > el.clientWidth) el.scrollLeft += tab.getBoundingClientRect().left - el.getBoundingClientRect().left - (el.clientWidth - tab.offsetWidth) / 2;
  }, [current]);
  return strip;
}
