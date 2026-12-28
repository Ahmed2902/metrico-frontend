"use client";

import { NoStore } from "@/shared/components/NoStore";
import { useSession } from "@/modules/session/SessionProvider";
import { LiveCustomersScreen } from "./LiveCustomersScreen";

export function CustomersScreen() {
  const { store } = useSession();
  return store ? <LiveCustomersScreen key={store.id} storeId={store.id} /> : <NoStore title="Customers" testId="customers-screen" />;
}
