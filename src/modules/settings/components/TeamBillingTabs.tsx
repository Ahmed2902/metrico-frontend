"use client";

import { Badge, Button, Card } from "@/shared/design-system";
import type { TeamMember } from "@/modules/demo-data/types";
import { lockedReason } from "@/modules/team/roles";
import { ROLES } from "../settings-tools";
import { Field } from "./form-kit";

/** The sample team on demo data: every control of the real tab is there to be seen, and none can be used. */
export function TeamTab({ members }: { members: TeamMember[] }) {
  const roles = ROLES.filter((r) => r !== "Owner").map((r) => <option key={r}>{r}</option>);
  return (
    <div className="mx-stack" data-testid="team-tab">
      <p className="mx-note" role="status" data-testid="team-locked" style={{ margin: 0 }}>{lockedReason()}</p>
      <Card title="Members" padded={false}>
        <ul className="mx-finding-list">
          {members.map((m) => (
            <li key={m.id} data-member={m.email}>
              <div className="mx-finding-head"><span className="mx-avatar" aria-hidden="true">{m.email.slice(0, 1).toUpperCase()}</span><strong>{m.email}</strong>{m.status === "Invited" ? <Badge tone="warning">Invited</Badge> : null}</div>
              <div className="mx-row">
                {m.role === "Owner" ? <span className="mx-note">Owner (cannot be changed here)</span> : (
                  <>
                    <label className="mx-filter-field"><span>Role</span><select aria-label={`Role for ${m.email}`} value={m.role} disabled onChange={() => undefined}>{roles}</select></label>
                    <Button variant="ghost" disabled aria-label={`Remove ${m.email}`}>Remove</Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Invite a team member">
        <div className="mx-stack">
          <div className="mx-row">
            <Field label="Email"><input aria-label="Invite email" type="email" disabled /></Field>
            <Field label="Role"><select aria-label="Invite role" defaultValue="Analyst" disabled>{roles}</select></Field>
          </div>
          <p className="mx-note">Owner and Admin can change settings. Analyst can read everything and build reports. Viewer can only read.</p>
          <div className="mx-row"><Button variant="primary" disabled>Send invite</Button><span className="mx-note">{lockedReason()}</span></div>
        </div>
      </Card>
    </div>
  );
}
