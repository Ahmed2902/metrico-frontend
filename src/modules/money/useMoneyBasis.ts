"use client";

import { useCallback, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useDataSource, useDemoScenario } from "@/modules/demo-data/scenario";
import { chosenBasis, storageKey, type BasisChoice } from "./money-basis.model";

/** When Money counts revenue, remembered per store in this browser. Real data and each demo store keep their own choice, so trying one in the demo never changes the real screen.
    With nothing chosen it is null, so the server decides and its answer says which one it applied. Storage that cannot be read just means the default. */
export function useMoneyBasis(): [BasisChoice | null, (next: BasisChoice) => void] {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  const [scenario] = useDemoScenario(store?.id);
  const live = source === "live";
  const key = store ? storageKey(store.id, live ? "live" : scenario) : null;
  const [picked, setPicked] = useState<{ key: string | null; value: string | null }>({ key: null, value: null });
  const read = () => { try { return key ? window.localStorage.getItem(key) : null; } catch { return null; } };
  const stored = picked.key === key ? picked.value : read();
  const set = useCallback((next: BasisChoice) => {
    setPicked({ key, value: next });
    try { if (key) window.localStorage.setItem(key, next); } catch { /* the choice still holds for this visit */ }
  }, [key]);
  return [chosenBasis(stored, null), set];
}
