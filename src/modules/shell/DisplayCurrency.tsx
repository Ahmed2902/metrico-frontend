"use client";

import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource } from "@/modules/demo-data/scenario";
import { setDisplayCurrency } from "@/shared/lib/display-currency";

/** Sets the currency money screens write, before they render: the store's own on real data, EGP on sample data. Draws nothing. */
export function DisplayCurrency() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  setDisplayCurrency(source === "live" ? store?.currencyCode : "EGP");
  return null;
}
