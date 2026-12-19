"use client";

import { useSession } from "@/modules/session/SessionProvider";

/** The store's name in the top bar. It is a label, not a menu: nothing opens when it is pressed. */
export function StoreSwitcher({ active }: { active: boolean }) {
  const { store } = useSession();
  return (
    <div className="mx-store-switcher">
      <span className="mx-store-trigger mx-store-label" data-testid="store-name">
        <i className={active ? "stride-v2-health-dot active" : "stride-v2-health-dot"} aria-hidden="true" />
        <span>{store?.name ?? "Metrico workspace"}</span>
      </span>
    </div>
  );
}
