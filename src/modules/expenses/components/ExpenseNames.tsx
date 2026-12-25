"use client";

import { useState } from "react";
import { Badge, Button } from "@/shared/design-system";
import { Field, FormErrors } from "@/modules/settings/components/form-kit";
import { addDepartment, addGroup, editName, type Group, type GroupCategory, type Named } from "../expenses.api";
import { CATEGORIES, MAX_TEXT } from "../expenses.model";
import { useSave, type Ctx } from "./expense-kit";

type Of = "groups" | "departments";
function NameRow({ n, of, ctx }: { n: Named; of: Of; ctx: Ctx }) {
  const [name, setName] = useState<string | null>(null);
  const save = useSave();
  const put = (body: { name?: string; archived?: boolean }, message: string) => save.run(() => editName(ctx.storeId, of, n.id, body), () => { setName(null); ctx.changed(message); });
  const category = of === "groups" ? CATEGORIES.find((c) => c.id === (n as Group).category)?.label : null;
  return (
    <li data-name={n.id}>
      {name === null ? <div className="mx-exp-line"><span className="mx-exp-what"><strong>{n.name}</strong>{category ? <span className="mx-note">{category}</span> : null}</span>{n.archived ? <Badge>Archived</Badge> : null}
        {ctx.canEdit ? <span className="mx-exp-acts"><Button variant="ghost" aria-label={`Rename ${n.name}`} onClick={() => setName(n.name)}>Rename</Button><Button variant="ghost" disabled={save.busy} aria-label={`${n.archived ? "Use" : "Archive"} ${n.name}${n.archived ? " again" : ""}`} onClick={() => void put({ archived: !n.archived }, `"${n.name}" ${n.archived ? "can be chosen again" : "is archived. Its expenses keep the name"}.`)}>{n.archived ? "Use again" : "Archive"}</Button></span> : null}</div>
        : <form className="mx-exp-inline" noValidate aria-label={`Rename ${n.name}`} onSubmit={(e) => { e.preventDefault(); if (!name.trim()) save.setErrors(["Enter a name."]); else void put({ name: name.trim() }, `Renamed to "${name.trim()}".`); }}><Field label="Name"><input autoFocus value={name} maxLength={MAX_TEXT.group} onChange={(e) => setName(e.target.value)} /></Field><div className="mx-row"><Button variant="primary" type="submit" disabled={save.busy}>Save name</Button><Button type="button" variant="ghost" onClick={() => setName(null)}>Cancel</Button></div></form>}
      <FormErrors errors={save.errors} />
    </li>
  );
}
function NameList({ of, ctx }: { of: Of; ctx: Ctx }) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<GroupCategory>("OPERATIONS");
  const save = useSave(), one = of === "groups" ? "group" : "department", list: Named[] = of === "groups" ? ctx.groups : ctx.departments;
  return (
    <section aria-label={of === "groups" ? "Groups" : "Departments"}>
      <h3>{of === "groups" ? "Groups" : "Departments"}</h3>
      {list.length ? <ul className="mx-exp-list">{[...list].sort((a, b) => Number(a.archived) - Number(b.archived)).map((n) => <NameRow key={n.id} n={n} of={of} ctx={ctx} />)}</ul> : <p className="mx-note">None yet.</p>}
      {ctx.canEdit ? (
        <form className="mx-exp-inline" noValidate aria-label={`Add a ${one}`} onSubmit={(e) => { e.preventDefault(); if (!name.trim()) { save.setErrors(["Enter a name."]); return; }
          void save.run<Named>(() => (of === "groups" ? addGroup(ctx.storeId, { name: name.trim(), category }) : addDepartment(ctx.storeId, { name: name.trim() })), (n) => { setName(""); ctx.changed(`"${n.name}" added.`); }); }}>
          <div className="mx-exp-two"><Field label={`New ${one}`}><input value={name} maxLength={MAX_TEXT.group} onChange={(e) => setName(e.target.value)} /></Field>
            {of === "groups" ? <Field label="Kind of cost" hint="This cannot be changed once the group is used."><select value={category} onChange={(e) => setCategory(e.target.value as GroupCategory)}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></Field> : null}</div>
          <FormErrors errors={save.errors} />
          <div className="mx-row"><Button type="submit" disabled={save.busy}>Add {one}</Button></div>
        </form>
      ) : null}
    </section>
  );
}
/** Names can change and be put away. They are never deleted: old expenses keep them. */
export function ExpenseNames({ ctx, message }: { ctx: Ctx; message: string }) {
  return <div className="mx-exp mx-exp-detail">{message ? <p className="mx-note" aria-hidden="true">{message}</p> : null}<p className="mx-note">An archived name stays on its expenses and is not offered for new ones.</p><NameList of="groups" ctx={ctx} /><NameList of="departments" ctx={ctx} /></div>;
}
