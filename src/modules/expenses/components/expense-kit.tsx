"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/shared/design-system";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { failureText } from "@/modules/settings/costs-live.model";
import { addDepartment, addGroup, type Group, type GroupCategory, type Named, type Paging } from "../expenses.api";
import { CATEGORIES, MAX_TEXT } from "../expenses.model";

/** What every part of the page needs. `changed` says what was done, reads the page again. */
export type Ctx = {
  storeId: string; demo: boolean; /** The role may change it, and this is not demo data. */ canEdit: boolean; currency: string; today: string;
  groups: Group[]; departments: Named[]; /** Goes up after every change. */ version: number; changed: (message: string) => void;
};

/** One save at a time; a refusal shows the server's sentence. */
export function useSave() {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  async function run<T>(work: () => Promise<T>, done: (result: T) => void) {
    setBusy(true); setErrors([]);
    try { done(await work()); } catch (e) { setErrors([failureText(e)]); } finally { setBusy(false); }
  }
  return { busy, errors, setErrors, run };
}

type Read<T> = { data: T | null; error: string | null; status: number | null; /** The server's name for a refusal, for logic only. */ code: string | null; loading: boolean; reload: () => void };
/** Reads again when `key` changes. What was read stays on screen meanwhile, unless `subject` (the store, the month) changed. */
export function useRead<T>(read: () => Promise<T>, subject: string, key: string | number): Read<T> {
  const [s, setS] = useState<{ subject: string; data: T | null; error: string | null; status: number | null; code: string | null; loading: boolean }>({ subject, data: null, error: null, status: null, code: null, loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let late = false;
    setS((p) => ({ subject, data: p.subject === subject ? p.data : null, error: null, status: null, code: null, loading: true }));
    read().then((data) => { if (!late) setS({ subject, data, error: null, status: 200, code: null, loading: false }); }, (e: unknown) => {
      if (!late) setS((p) => ({ ...p, loading: false, status: (e as { status?: number })?.status ?? null, code: (e as { code?: string })?.code ?? null, error: e instanceof Error ? e.message : "Try again in a moment." }));
    });
    return () => { late = true; };
    // `read` is new on every render; `subject` and `key` name what it reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject, key, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const same = s.subject === subject;
  return { data: same ? s.data : null, error: same ? s.error : null, status: same ? s.status : null, code: same ? s.code : null, loading: s.loading || !same, reload };
}

/** Every page of a list, one request after the other. The server allows 100 rows a page. */
export async function readAll<R extends { items: unknown[]; pagination: Paging }>(read: (page: number) => Promise<R>): Promise<R> {
  const first = await read(1), items = [...first.items];
  for (let page = 2; items.length < first.pagination.total && page <= 20; page += 1) {
    const next = await read(page);
    if (next.items.length === 0) break;
    items.push(...next.items);
  }
  return { ...first, items } as R;
}

export function ReadError({ what, error, retry }: { what: string; error: string; retry: () => void }) {
  return <p role="alert" className="mx-exp-warn">Could not load {what}. {error} <Button onClick={retry}>Try again</Button></p>;
}

/** A group or department: choose one, or add a new one on the spot. */
export function NameSelect({ of, value, onChange, ctx, keep, disabled }: { of: "groups" | "departments"; value: string; onChange: (id: string) => void; ctx: Ctx; /** An archived one that is in use here stays choosable. */ keep?: { id: string; name: string } | null; disabled?: boolean }) {
  const one = of === "groups" ? "group" : "department";
  const [added, setAdded] = useState<Named[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<GroupCategory>("OPERATIONS");
  const save = useSave();
  const known: { id: string; name: string }[] = [...(of === "groups" ? ctx.groups : ctx.departments).filter((g) => !g.archived), ...added];
  const options = [...known, ...(keep ? [keep] : [])].filter((o, i, all) => all.findIndex((x) => x.id === o.id) === i);
  async function add() {
    if (!name.trim()) { save.setErrors(["Enter a name."]); return; }
    await save.run<Named>(() => (of === "groups" ? addGroup(ctx.storeId, { name: name.trim(), category }) : addDepartment(ctx.storeId, { name: name.trim() })), (made) => { setAdded((a) => [...a, made]); onChange(made.id); setName(""); setOpen(false); });
  }
  return (
    <div className="mx-exp-pick">
      <Field label={of === "groups" ? "Group" : "Department (optional)"}>
        <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
          <option value="">{of === "groups" ? "Choose a group" : "No department"}</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </Field>
      {open ? (
        <div className="mx-exp-inline" role="group" aria-label={`New ${one}`}>
          <Field label={`Name of the new ${one}`}><input autoFocus value={name} maxLength={MAX_TEXT.group} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void add(); } }} /></Field>
          {of === "groups" ? <Field label="Kind of cost" hint="This cannot be changed once the group is used."><select value={category} onChange={(e) => setCategory(e.target.value as GroupCategory)}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></Field> : null}
          <div className="mx-row"><Button type="button" disabled={save.busy} onClick={() => void add()}>{save.busy ? "Adding…" : `Add ${one}`}</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button></div>
          <FormErrors errors={save.errors} />
        </div>
      ) : disabled ? null : <button type="button" className="mx-link-button" onClick={() => setOpen(true)}>New {one}</button>}
    </div>
  );
}
