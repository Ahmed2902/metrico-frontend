"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card } from "@/shared/design-system";
import { formatStoreDate } from "@/shared/lib/store-time";
import {
  cancelInvitation, changeMemberRole, getTeam, inviteMember, isForbidden, keepSeats, listMembers, removeMember, restoreMember, resendInvitation, teamErrorText,
  type InvitableRole, type Role, type StoreMember, type Team, type TeamMember,
} from "./team.api";
import { ROLES, ROLE_HELP, ROLE_LABEL, normalizeRole } from "./roles";
import { INVITATION_STATUS, SEAT_OVER, assignableRoles, canManageInvitation, canManageMember, disabledText, inviteDone, memberLine, memberName, roleChoices, seatsDetail, seatsText, validateInvite } from "./team.model";

/* The real team: who is on the store, in which role, how many seats the plan has, and who is invited. Owners and admins change it; everyone else sees who is
   on the store. The server enforces every rule and its messages are shown as they are. */
export function LiveTeamTab({ storeId, role, userId, timeZone }: { storeId: string; role: string | null | undefined; userId: string | null | undefined; timeZone: string }) {
  const me = normalizeRole(role);
  const [team, setTeam] = useState<Team | null>(null);
  const [plain, setPlain] = useState<StoreMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    getTeam(storeId).then((t) => { setTeam(t); setPlain(null); }).catch(async (e: unknown) => {
      // Analysts and viewers cannot manage the team but can see who is on the store.
      if (isForbidden(e)) { try { setPlain((await listMembers(storeId)).members); setTeam(null); } catch (e2) { setError(teamErrorText(e2)); } }
      else { setTeam(null); setError(teamErrorText(e)); }
    });
  }, [storeId]);
  useEffect(() => { load(); }, [load]);

  const act = async (key: string, run: () => Promise<unknown>, done: string) => {
    setBusy(key); setNotice(null); setConfirm(null);
    try { await run(); if (done) setNotice({ tone: "success", text: done }); load(); }
    catch (e) { setNotice({ tone: "danger", text: teamErrorText(e) }); load(); }
    finally { setBusy(null); }
  };

  if (error) return <div role="alert" data-testid="team-error">{error} <Button variant="ghost" onClick={load}>Try again</Button></div>;
  if (!team && !plain) return <p className="mx-note" role="status">Loading the team…</p>;

  if (plain) {
    return (
      <div className="mx-stack" data-testid="team-readonly">
        <Card title="Team" padded={false}>
          <p className="mx-note" style={{ margin: 0, padding: "var(--mx-space-3) var(--mx-space-4)" }}>Only owners and admins can invite or remove people. This is who is on the store.</p>
          <ul className="mx-finding-list">{plain.map((m) => <li key={m.userId}><div className="mx-finding-head"><strong>{memberLine(m)}</strong><Badge tone="neutral">{ROLE_LABEL[m.role] ?? m.role}</Badge></div></li>)}</ul>
        </Card>
      </div>
    );
  }
  const t = team as Team;
  const active = t.members.filter((m) => m.status === "ACTIVE"), removed = t.members.filter((m) => m.status === "DISABLED");
  const full = t.seats.available !== null && t.seats.available <= 0;
  return (
    <div className="mx-stack" data-testid="team-live">
      {notice ? <p role={notice.tone === "danger" ? "alert" : "status"} data-tone={notice.tone} data-testid="team-notice" style={{ margin: 0 }}>{notice.text}</p> : null}

      <Card title="Seats">
        <div className="mx-stack" data-testid="team-seats">
          <p style={{ margin: 0 }}><strong>{seatsText(t.seats)}</strong>{t.seats.plan ? <span className="mx-note"> · {t.seats.plan} plan</span> : null}</p>
          <p className="mx-note" style={{ margin: 0 }}>{seatsDetail(t.seats)} Pending invitations hold a seat until they are accepted, cancelled or expire.</p>
          {t.seats.overLimit ? <p role="status" data-testid="team-over-limit" style={{ margin: 0 }}><Badge tone="warning">Over the limit</Badge> {SEAT_OVER}</p> : null}
        </div>
      </Card>

      <Card title="People" padded={false}>
        <ul className="mx-finding-list" data-testid="team-members">
          {active.map((m) => <MemberRow key={m.userId} m={m} me={me} userId={userId} timeZone={timeZone} busy={busy} confirm={confirm} setConfirm={setConfirm}
            onRole={(r) => void act(`role-${m.userId}`, () => changeMemberRole(storeId, m.userId, r), `${memberName(m)} is now ${ROLE_LABEL[r]}.`)}
            onRemove={() => void act(`rm-${m.userId}`, () => removeMember(storeId, m.userId), `${memberName(m)} was removed. Their seat is free and any AI connections they had are revoked.`)} />)}
        </ul>
      </Card>

      {t.invitations.length ? (
        <Card title="Invitations" padded={false}>
          <ul className="mx-finding-list" data-testid="team-invitations">
            {t.invitations.map((i) => (
              <li key={i.id} data-invitation={i.id}>
                <div className="mx-finding-head"><strong>{i.email}</strong><span className="mx-row" style={{ gap: "var(--mx-space-2)" }}><Badge tone="neutral">{ROLE_LABEL[i.role]}</Badge><Badge tone={INVITATION_STATUS[i.status].tone}>{INVITATION_STATUS[i.status].text}</Badge></span></div>
                <p className="mx-note" style={{ margin: 0 }}>Invited {formatStoreDate(i.invitedAt, timeZone)}{i.lastSentAt ? ` · last sent ${formatStoreDate(i.lastSentAt, timeZone)}` : ""} · {i.status === "EXPIRED" ? "expired" : "expires"} {formatStoreDate(i.expiresAt, timeZone)}</p>
                {canManageInvitation(me, i) ? (
                  <div className="mx-row">
                    <Button onClick={() => void act(`re-${i.id}`, () => resendInvitation(storeId, i.id), `Invitation sent again to ${i.email}.`)} disabled={busy !== null}>Resend</Button>
                    <Button variant="ghost" onClick={() => void act(`cx-${i.id}`, () => cancelInvitation(storeId, i.id), `Invitation for ${i.email} cancelled. Its seat is free.`)} disabled={busy !== null} aria-label={`Cancel the invitation for ${i.email}`}>Cancel invitation</Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {removed.length ? (
        <Card title="Removed" padded={false}>
          <ul className="mx-finding-list" data-testid="team-removed">
            {removed.map((m) => (
              <li key={m.userId} data-member={m.userId}>
                <div className="mx-finding-head"><strong>{memberLine(m)}</strong><Badge tone="neutral">{ROLE_LABEL[m.role]}</Badge></div>
                <p className="mx-note" style={{ margin: 0 }}>{disabledText(m.disabledReason)}. They cannot open the store and take no seat.</p>
                {canManageMember(me, userId, m) ? <div><Button onClick={() => void act(`rs-${m.userId}`, () => restoreMember(storeId, m.userId), `${memberName(m)} was restored.`)} disabled={busy !== null || full} aria-label={`Restore ${memberName(m)}`}>Restore</Button>{full ? <span className="mx-note"> No seat is free.</span> : null}</div> : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <InviteForm key={t.invitations.length + t.members.length} me={me} full={full} existing={t.members} pending={t.invitations} busy={busy !== null}
        onInvite={(email, r) => void act("invite", async () => { const out = await inviteMember(storeId, { email, role: r }); setNotice({ tone: out.emailSent ? "success" : "danger", text: inviteDone(email, out.emailSent) }); }, "")}
        seatText={t.seats.available === null ? null : full ? "No seat is free. Remove someone, cancel an invitation, or upgrade to invite more people." : null} />

      {me === "OWNER" && t.seats.overLimit ? <KeepSeats members={active} busy={busy !== null} onKeep={(ids) => void act("keep", () => keepSeats(storeId, ids), "Seats updated. The people you did not keep were removed.")} userId={userId} limit={t.seats.limit} /> : null}

      <Card title="Roles">
        <ul className="mx-plain" aria-label="What each role can do">{ROLES.map((r) => <li key={r} className="mx-note"><strong>{ROLE_LABEL[r]}.</strong> {ROLE_HELP[r]}</li>)}</ul>
      </Card>
    </div>
  );
}

function MemberRow({ m, me, userId, timeZone, busy, confirm, setConfirm, onRole, onRemove }: { m: TeamMember; me: Role | null; userId: string | null | undefined; timeZone: string; busy: string | null; confirm: string | null; setConfirm: (k: string | null) => void; onRole: (r: Role) => void; onRemove: () => void }) {
  const manage = canManageMember(me, userId, m);
  const you = m.userId === userId;
  return (
    <li data-member={m.userId} data-role={m.role}>
      <div className="mx-finding-head"><strong>{memberLine(m)}{you ? " · you" : ""}</strong>{manage ? (
        <select aria-label={`Role for ${memberName(m)}`} value={m.role} onChange={(e) => onRole(e.target.value as Role)} disabled={busy !== null}>
          {Array.from(new Set([m.role, ...roleChoices(me, m.role)])).map((r) => <option key={r} value={r} disabled={r === "OWNER" || (r === "ADMIN" && me !== "OWNER")}>{ROLE_LABEL[r]}</option>)}
        </select>
      ) : <Badge tone={m.role === "OWNER" ? "info" : "neutral"}>{ROLE_LABEL[m.role]}</Badge>}</div>
      <p className="mx-note" style={{ margin: 0 }}>{m.role === "OWNER" ? "Shopify account owner. " : ""}Joined {m.joinedAt ? formatStoreDate(m.joinedAt, timeZone) : "Unknown"} · last seen {m.lastSeenAt ? formatStoreDate(m.lastSeenAt, timeZone, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "Unknown"}</p>
      {manage ? (
        confirm === `rm-${m.userId}` ? (
          <div className="mx-row" role="group" aria-label={`Confirm removing ${memberName(m)}`}>
            <span className="mx-note">They lose access at once, their AI connections are revoked and their seat is free. Remove them?</span>
            <Button variant="primary" onClick={onRemove}>Yes, remove</Button>
            <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
          </div>
        ) : <div><Button variant="ghost" onClick={() => setConfirm(`rm-${m.userId}`)} disabled={busy !== null} aria-label={`Remove ${memberName(m)}`}>Remove</Button></div>
      ) : null}
    </li>
  );
}

function InviteForm({ me, full, existing, pending, busy, onInvite, seatText }: { me: Role | null; full: boolean; existing: TeamMember[]; pending: { email: string }[]; busy: boolean; onInvite: (email: string, role: InvitableRole) => void; seatText: string | null }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InvitableRole>("ANALYST");
  const [problem, setProblem] = useState<string | null>(null);
  if (me !== "OWNER" && me !== "ADMIN") return null;
  const roles = assignableRoles(me);
  return (
    <Card title="Invite someone">
      <form className="mx-stack" data-testid="invite-form" onSubmit={(e) => { e.preventDefault(); const p = validateInvite(email, existing, pending); setProblem(p); if (!p) { onInvite(email.trim(), role); setEmail(""); } }}>
        <div className="mx-row">
          <label className="mx-filter-field"><span>Email</span><input type="email" aria-label="Invite email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" /></label>
          <label className="mx-filter-field"><span>Role</span><select aria-label="Invite role" value={role} onChange={(e) => setRole(e.target.value as InvitableRole)}>{roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label>
        </div>
        <p className="mx-note" style={{ margin: 0 }}>{ROLE_HELP[role]} The invitation lasts 7 days. The person must open the store from Shopify Admin with the same email address.</p>
        {seatText ? <p className="mx-note" role="status" data-testid="invite-no-seat" style={{ margin: 0 }}>{seatText}</p> : null}
        {problem ? <p role="alert" data-testid="invite-problem" style={{ margin: 0 }}>{problem}</p> : null}
        <div><Button variant="primary" type="submit" disabled={busy || full}>Send invitation</Button></div>
      </form>
    </Card>
  );
}

function KeepSeats({ members, busy, onKeep, userId, limit }: { members: TeamMember[]; busy: boolean; onKeep: (ids: string[]) => void; userId: string | null | undefined; limit: number | null }) {
  const owner = members.find((m) => m.role === "OWNER");
  const [keep, setKeep] = useState<string[]>(members.map((m) => m.userId));
  const toggle = (id: string) => setKeep((k) => (k.includes(id) ? k.filter((x) => x !== id) : [...k, id]));
  return (
    <Card title="Choose who keeps a seat">
      <div className="mx-stack" data-testid="keep-seats">
        <p className="mx-note" style={{ margin: 0 }}>After a downgrade the plan has {limit ?? "fewer"} seats. People you do not keep are removed (not deleted) and pending invitations are cancelled, oldest kept first, until the team fits.</p>
        {members.map((m) => <label key={m.userId} className="mx-row" style={{ gap: "var(--mx-space-2)" }}><input type="checkbox" checked={keep.includes(m.userId)} disabled={m.role === "OWNER" || m.userId === userId} onChange={() => toggle(m.userId)} /> {memberLine(m)} · {ROLE_LABEL[m.role]}</label>)}
        <div><Button variant="primary" disabled={busy} onClick={() => { if (window.confirm("Remove the people who are not ticked?")) onKeep(Array.from(new Set([...(owner ? [owner.userId] : []), ...keep]))); }}>Apply</Button></div>
      </div>
    </Card>
  );
}
