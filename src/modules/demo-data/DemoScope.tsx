"use client";

import { Fragment, type ReactNode } from "react";
import { LoadingState } from "@/shared/design-system";
import { DemoShown } from "@/shared/design-system/demo-shown";
import { useSession } from "@/modules/session/SessionProvider";
import { useDemoAnswered } from "./dev-store";
import { readDataSource, useDataChoice } from "./scenario";

/** Around every page. Demo data comes from the server through the same screens as real data, so changing the data starts the page again and nothing of one is left in the other.
    Until the server has said whether this store may show demo data, a page that was left on demo waits instead of showing the real store for a moment. */
export function DemoScope({ children }: { children: ReactNode }) {
  const { store } = useSession();
  const [choice] = useDataChoice(store?.id);
  const answered = useDemoAnswered(store?.id);
  if (store && !answered && readDataSource(store.id) === "demo") return <LoadingState />;
  return <DemoShown.Provider value={!!store && choice !== "real"}><Fragment key={choice}>{children}</Fragment></DemoShown.Provider>;
}
