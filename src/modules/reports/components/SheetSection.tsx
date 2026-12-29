"use client";

import { moneyAllowed } from "@/shared/lib/money-access";
import { dateText, periodText } from "../report-snapshots.model";
import { atEnd, cellText, figureChange, hiddenText, withDates, type Sheet, type SheetTable } from "../sheet.model";
import { Tile, Tiles } from "./report-layout";

const Unknown = () => <span className="mx-sheet-unknown">Unknown</span>;

/** Any section that is a sheet: its figures, its tables and its notes, as the server sent them. In a narrow place each row is a block with the name of every value, so nothing is cut off. */
export function SheetSection({ sheet: s }: { sheet: Sheet }) {
  const text = (value: Parameters<typeof cellText>[0], unit: Parameters<typeof cellText>[1]) => cellText(value, unit, moneyAllowed() ? s.currency : null, dateText);
  const c = s.comparison;
  return (
    <div className="mx-stack mx-sheet" data-testid="sheet">
      {/* Said once: often a note of the server says it already. */}
      {s.asOf && !s.notes.some((n) => n.includes(s.asOf!)) ? <p className="mx-note">As it was on {dateText(s.asOf)}.</p> : null}
      {s.figures.length ? (
        <Tiles>
          {s.figures.map((f) => {
            const value = text(f.value, f.unit), change = figureChange(f, c);
            return <Tile key={f.key} testId={`sheet-${f.key}`} label={f.label} hint={change ? <span data-tone={change.tone}>{change.text}</span> : undefined}>{value === null ? <Unknown /> : f.atLeast ? `At least ${value}` : value}</Tile>;
          })}
        </Tiles>
      ) : null}
      {c ? <p className="mx-note" data-testid="sheet-comparison">{c.complete ? `Changes are against ${periodText(c)}.` : c.note ?? "Nothing is compared, because the period before is not complete."}</p> : null}
      {s.tables.map((t) => <Table key={t.key} table={t} text={text} />)}
      {s.tablesSuppressedRows ? <p className="mx-note">{hiddenText(s.tablesSuppressedRows)}</p> : null}
      {s.notes.length ? <div className="mx-sheet-notes">{s.notes.map((n) => <p key={n} className="mx-note">{withDates(n, dateText)}</p>)}</div> : null}
    </div>
  );
}

function Table({ table: t, text }: { table: SheetTable; text: (value: SheetTable["rows"][number]["values"][number] | undefined, unit: SheetTable["columns"][number]["unit"]) => string | null }) {
  return (
    <div className="mx-sheet-block" data-testid={`sheet-table-${t.key}`}>
      <h4>{t.title}</h4>
      {/* Not a <table>: the app gives every table a least width and its own colours, and on a phone the rows are blocks. The roles say what it is in both. */}
      {t.rows.length === 0 ? <p className="mx-note">{t.empty}</p> : (
        <div role="table" aria-label={t.title} className="mx-sheet-table">
          <div role="rowgroup" className="mx-sheet-head" data-empty={t.columns.length === 0 || undefined}><div role="row"><span role="columnheader"><span className="mx-visually-hidden">Name</span></span>{t.columns.map((c, i) => <span key={i} role="columnheader" data-align={atEnd(c.unit) ? "end" : undefined}>{c.label}</span>)}</div></div>
          <div role="rowgroup" className="mx-sheet-body">
            {t.rows.map((r, n) => (
              <div key={n} role="row">
                <span role="rowheader">{r.label}{r.detail ? <small>{withDates(r.detail, dateText)}</small> : null}</span>
                {t.columns.map((c, i) => <span key={i} role="cell" data-align={atEnd(c.unit) ? "end" : undefined}><span className="mx-sheet-label" aria-hidden="true">{c.label}</span>{text(r.values[i], c.unit) ?? <Unknown />}</span>)}
              </div>
            ))}
          </div>
        </div>
      )}
      {t.rowsSuppressedRows ? <p className="mx-note">{hiddenText(t.rowsSuppressedRows)}</p> : null}
      {t.more > 0 ? <p className="mx-note">{t.more.toLocaleString("en-US")} more not shown.</p> : null}
    </div>
  );
}
