"use client";

import { Fragment, useSyncExternalStore, type ReactNode } from "react";
import { demoIsSlow, subscribeDemoWait } from "@/modules/demo/demo-wait";
import { LoadingState } from "@/shared/design-system";
import { DemoShown } from "@/shared/design-system/demo-shown";
import { useSession } from "@/modules/session/SessionProvider";
import { useDemoAnswered } from "./dev-store";
import { readDataSource, useDataChoice } from "./scenario";

/** Said while the server is still building the demo store, so a page of empty cards does not look broken. */
function DemoWait() {
  const slow = useSyncExternalStore(subscribeDemoWait, demoIsSlow, () => false);
  return <div role="status" data-testid="demo-wait">{slow ? <p className="mx-demo-wait">Preparing the demo store. The first time can take up to a minute.</p> : null}</div>;
}

/** Around every page. Demo data comes from the server through the same screens as real data, so changing the data starts the page again and nothing of one is left in the other.
    Until the server has said whether this store may show demo data, a page that was left on demo waits instead of showing the real store for a moment. */
export function DemoScope({ children }: { children: ReactNode }) {
  const { store } = useSession();
  const [choice] = useDataChoice(store?.id);
  const answered = useDemoAnswered(store?.id);
  if (store && !answered && readDataSource(store.id) === "demo") return <LoadingState />;
  const demo = !!store && choice !== "real";
  return <DemoShown.Provider value={demo}>{demo ? <DemoWait /> : null}<Fragment key={choice}>{children}</Fragment></DemoShown.Provider>;
}
