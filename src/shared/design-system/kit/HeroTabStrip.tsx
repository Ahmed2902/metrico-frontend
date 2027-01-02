"use client";

import { useId, type ReactNode } from "react";
import { RestrictedValue } from "../Restricted";
import { ConnectCourierPrompt, UnknownValue } from "../ValueStates";
import { moneyAllowed } from "@/shared/lib/money-access";
import { EmptyChart } from "./EmptyChart";
import { ChangeChip } from "./ChangeChip";
import { isUnknown, knownPart, type Formatter, type Metric } from "./metric";
import { useUrlChoice } from "./useUrlChoice";

export type HeroItem = { id: string; label: string; metric: Metric; format: Formatter; /** Only exists with a courier. Without one the slot and its panel say so instead of disappearing. */ courierOnly?: boolean; /** A money number: roles that may not see money get one plain state, with no change and no chart. */ money?: boolean };

/* Three to five big numbers in a row. Choosing one shows its chart and breakdown underneath (`children`). The choice stays in the URL.
   A number that is only partly known shows its known part and "Not complete", an unknown one reads "Unknown", never 0, and a missing previous period shows no change. */
export const HERO_MAX = 5;

export function HeroTabStrip({ items: all, param = "metric", ariaLabel, courierConnected = true, variant = "strip", children }: { items: HeroItem[]; param?: string; ariaLabel: string; courierConnected?: boolean; /** "card": one card with the chosen number and its chart on top, and the numbers to choose from as tiles under it. */ variant?: "strip" | "card"; children: (item: HeroItem) => ReactNode }) {
  // Three to five numbers: more is too crowded, so anything past five is not drawn.
  const items = all.slice(0, HERO_MAX);
  const [activeId, setActive] = useUrlChoice(param, items.map((i) => i.id), items[0]!.id);
  const base = useId();
  const active = items.find((i) => i.id === activeId) ?? items[0]!;
  const onKey = (event: React.KeyboardEvent, index: number) => {
    const to = event.key === "ArrowRight" ? (index + 1) % items.length : event.key === "ArrowLeft" ? (index + items.length - 1) % items.length : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : null;
    if (to === null) return;
    event.preventDefault();
    setActive(items[to]!.id);
    document.getElementById(`${base}-tab-${items[to]!.id}`)?.focus();
  };
  const strip = (
      <div className="mx-hero-strip" role="tablist" aria-label={ariaLabel}>
        {items.map((item, index) => (
          <button key={item.id} id={`${base}-tab-${item.id}`} type="button" role="tab" className="mx-hero-tab" aria-selected={item.id === active.id} aria-controls={`${base}-panel`} tabIndex={item.id === active.id ? 0 : -1} onClick={() => setActive(item.id)} onKeyDown={(event) => onKey(event, index)}>
            <span className="mx-hero-label">{item.label}</span>
            {item.money && !moneyAllowed() ? <span className="mx-hero-value" data-restricted="true"><RestrictedValue /></span> : item.courierOnly && !courierConnected ? <span className="mx-hero-value mx-hero-courier" data-value-state="connect-courier">Connect a courier to see this</span> : (
              <>
                <span className="mx-hero-value">{!isUnknown(item.metric) ? item.format(item.metric.value as number) : knownPart(item.metric) !== null ? item.format(knownPart(item.metric)!) : <UnknownValue />}</span>
                {isUnknown(item.metric) ? (knownPart(item.metric) !== null ? <span className="mx-change" data-tone="flat">Not complete</span> : null) : <ChangeChip metric={item.metric} format={item.format} />}
              </>
            )}
          </button>
        ))}
      </div>
  );
  const panel = (
      <div id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${active.id}`} className="mx-hero-panel">{active.money && !moneyAllowed() ? <p className="mx-note" style={{ margin: 0 }}><RestrictedValue /></p> : active.courierOnly && !courierConnected ? <EmptyChart text="This graph needs a courier." action={<ConnectCourierPrompt />} height={260} /> : children(active)}</div>
  );
  return variant === "card"
    ? <div className="mx-hero mx-card mx-hero-card" data-variant="card">{panel}{strip}</div>
    : <div className="mx-hero">{strip}{panel}</div>;
}
