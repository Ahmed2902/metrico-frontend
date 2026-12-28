"use client";

import { NoStore } from "@/shared/components/NoStore";
import { useDemoShown } from "@/shared/design-system/demo-shown";
import { useSession } from "@/modules/session/SessionProvider";
import { LiveAdvisorScreen } from "./LiveAdvisorScreen";

export function AdvisorScreen() {
  const { store } = useSession();
  const demo = useDemoShown();
  return store ? <LiveAdvisorScreen key={store.id} storeId={store.id} currency={store.currencyCode ?? "EGP"} role={store.role} demo={demo} /> : <NoStore title="Advisor" testId="advisor-screen" />;
}
