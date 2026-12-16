"use client";

import { createContext, useContext, type ReactNode } from "react";

/* A hub screen shown inside another page (Business and Finance tabs). The page header is hidden and the outer Tabs show only the pinned tab, so the host page owns the title and the tab strip. The content is wrapped so tabs inside it behave normally. */
const Embed = createContext<{ pin: string | null } | null>(null);

export function EmbedPage({ pin, children }: { pin: string | null; children: ReactNode }) {
  return <Embed.Provider value={{ pin }}>{children}</Embed.Provider>;
}
export const useEmbed = () => useContext(Embed);
export function ResetEmbed({ children }: { children: ReactNode }) {
  return <Embed.Provider value={null}>{children}</Embed.Provider>;
}

/** Hides its children when the page is shown inside another page (Business, Finance). Lets server components such as the page header stay server components. */
export function HideInEmbed({ children }: { children: ReactNode }) {
  return useContext(Embed) ? null : <>{children}</>;
}
