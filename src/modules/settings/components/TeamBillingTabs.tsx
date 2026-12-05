"use client";

import { useState } from "react";
import { Badge, Button, Card } from "@/shared/design-system";
import type { SettingsDetail, TeamMember } from "@/modules/demo-data/types";
import { useLocalState } from "@/shared/hooks/useLocalState";
import { ROLES, validateInvite, type Role } from "../settings-tools";
import { Field, FormErrors } from "./form-kit";

export function TeamTab({ seed, storeKey }: { seed: TeamMember[]; storeKey: string }) {
  const [extra, setExtra] = useLocalState<{ added: TeamMember[]; removed: string[]; roles: Record<string, Role> }>(`metrico:team:${storeKey}`, { added: [], removed: [], roles: {} });
  const members = [...seed, ...extra.added].filter((m) => !extra.removed.includes(m.id)).map((m) => ({ ...m, role: extra.roles[m.id] ?? m.role }));
  const [invite, setInvite] = useState({ email: "", role: "Analyst" });
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="mx-stack" data-testid="team-tab">
      <Card title="Members" padded={false}>
        <ul className="mx-finding-list">
          {members.map((m) => (
            <li key={m.id} data-member={m.email}>
              <div className="mx-finding-head"><span className="mx-avatar" aria-hidden="true">{m.email.slice(0, 1).toUpperCase()}</span><strong>{m.email}</strong>{m.status === "Invited" ? <Badge tone="warning">Invited</Badge> : null}</div>
              <div className="mx-row">
                {m.role === "Owner" ? <span className="mx-note">Owner (cannot be changed here)</span> : (
                  <>
                    <label className="mx-filter-field"><span>Role</span>
                      <select aria-label={`Role for ${m.email}`} value={m.role} onChange={(e) => setExtra((x) => ({ ...x, roles: { ...x.roles, [m.id]: e.target.value as Role } }))}>{ROLES.filter((r) => r !== "Owner").map((r) => <option key={r}>{r}</option>)}</select>
                    </label>
                    <Button variant="ghost" onClick={() => setExtra((x) => ({ ...x, removed: [...x.removed, m.id] }))} aria-label={`Remove ${m.email}`}>Remove</Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Invite a team member">
        <form className="mx-stack" onSubmit={(e) => {
          e.preventDefault();
          const found = validateInvite(invite, members.map((m) => m.email));
          setErrors(found);
          if (found.length) return;
          setExtra((x) => ({ ...x, added: [...x.added, { id: `m-${x.added.length + 1}-${invite.email}`, email: invite.email.trim().toLowerCase(), role: invite.role as Role, status: "Invited" }] }));
          setMessage(`Invitation for ${invite.email.trim()} created for this demo. No email is sent.`);
          setInvite({ email: "", role: "Analyst" });
        }}>
          <div className="mx-row">
            <Field label="Email"><input aria-label="Invite email" type="email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} /></Field>
            <Field label="Role"><select aria-label="Invite role" value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}>{ROLES.filter((r) => r !== "Owner").map((r) => <option key={r}>{r}</option>)}</select></Field>
          </div>
          <p className="mx-note">Owner and Admin can change settings. Analyst can read everything and build reports. Viewer can only read.</p>
          <FormErrors errors={errors} />
          <div className="mx-row"><Button variant="primary" type="submit">Send invite</Button>{message ? <span className="mx-note" role="status">{message}</span> : null}</div>
        </form>
      </Card>
    </div>
  );
}

export function BillingTab({ billing, seats }: { billing: SettingsDetail["billing"]; seats: number }) {
  return (
    <div className="mx-stack" data-testid="billing-tab">
      <Card title="Plan">
        <p style={{ margin: 0 }}><strong>{billing.plan}</strong> · {billing.price} · renews on {billing.renews}</p>
        <p className="mx-note">This is a preview. Plan changes and payment happen in Shopify; your real plan is shown on the General tab.</p>
      </Card>
      <Card title="Usage and seats" padded={false}>
        <ul className="mx-finding-list">
          {billing.usage.map((u) => {
            const used = u.label === "Seats" ? seats : u.used;
            return (
              <li key={u.label}>
                <div className="mx-finding-head"><strong>{u.label}</strong><span className="mx-note">{used} of {u.limit}</span></div>
                <progress className="mx-progress" value={used} max={u.limit} aria-label={`${u.label} used`} />
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
