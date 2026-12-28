"use client";

import { useSession } from "@/modules/session/SessionProvider";
import { setDisplayCurrency } from "@/shared/lib/display-currency";

/** Sets the currency money screens write, before they render: the store's own. Its demo store is in the same one. Draws nothing. */
export function DisplayCurrency() {
  const { store } = useSession();
  setDisplayCurrency(store?.currencyCode ?? "EGP");
  return null;
}
