export type FilterChip = { id: string; label: string; /** The count the API sent. Null when it did not send one: no count is drawn, never (0). */ count: number | null };

/* Filter chips with counts for tables, for example "Stalled (4)". One chip is on at a time; the counts are the backend's. */
export function FilterChips({ chips, value, onChange, ariaLabel }: { chips: FilterChip[]; value: string; onChange: (id: string) => void; ariaLabel: string }) {
  return (
    <div className="mx-chips" role="group" aria-label={ariaLabel}>
      {chips.map((chip) => (
        <button key={chip.id} type="button" className="mx-chip" aria-pressed={chip.id === value} onClick={() => onChange(chip.id)}>
          {chip.label}{chip.count !== null ? <span className="mx-chip-count"> ({chip.count})</span> : null}
        </button>
      ))}
    </div>
  );
}
