"use client";

import type { ReactNode } from "react";
import { Card } from "../Components";
import { Tabs } from "../Interactive";
import { ResetEmbed } from "../embed";
import { useUrlChoice } from "./useUrlChoice";

export type TabbedCardTab = { id: string; label: string; content: ReactNode };

/* One card with 2 to 5 tabs under one shared header, for example Cash: On the road / Collected not paid / Paid out.
   Its tabs are its own: a page shown inside another page (Business) hides the page tabs, never these.
   The chosen tab stays in the URL (?cash=paid-out by default named after `param`), so a link reopens the same tab. */
export function TabbedCard({ title, tabs, param = "tab", actions, money = false }: { title: string; tabs: TabbedCardTab[]; param?: string; actions?: ReactNode; money?: boolean }) {
  const [active, setActive] = useUrlChoice(param, tabs.map((t) => t.id), tabs[0]!.id);
  return (
    <Card title={title} actions={actions} padded={false} money={money}>
      <div className="mx-tabbed-body">
        <ResetEmbed><Tabs tabs={tabs} active={active} onChange={setActive} /></ResetEmbed>
      </div>
    </Card>
  );
}
