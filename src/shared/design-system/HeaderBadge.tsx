"use client";

import { useDemoShown } from "./demo-shown";
import { PreviewDataBadge } from "./ValueStates";

/** "Preview data" beside a page's title: when the page says so, and always while the demo store is on screen. */
export function HeaderBadge({ preview }: { preview: boolean }) {
  const demo = useDemoShown();
  return preview || demo ? <PreviewDataBadge /> : null;
}
