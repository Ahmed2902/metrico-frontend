import type { Invitation, InvitableRole, Role, Seats, TeamMember } from "./team.api";
import { ROLE_LABEL } from "./roles";

/* Words and rules for the Team page. Pure functions. The server enforces every rule; these only keep the screen from offering what will be refused. */

export const memberName = (m: { name: string | null; email: string | null }) => m.name ?? m.email ?? "Unknown person";
export const memberLine = (m: { name: string | null; email: string | null }) => (m.name && m.email ? `${m.name} (${m.email})` : memberName(m));

export function seatsText(s: Seats): string {
  if (s.limit === null) return `${s.used} ${s.used === 1 ? "seat" : "seats"} used`;
  return `${s.used} of ${s.limit} seats used`;
}
export function seatsDetail(s: Seats): string {
  const parts = [`${s.members} ${s.members === 1 ? "person" : "people"}`, s.invited ? `${s.invited} invited` : null].filter(Boolean);
  return `${parts.join(" and ")}. ${s.available === null ? "" : s.available > 0 ? `${s.available} ${s.available === 1 ? "seat is" : "seats are"} free.` : "No seat is free."}`.trim();
}
export const SEAT_OVER = "This store has more people than its plan allows. Existing people keep working, but you cannot invite anyone new until you free a seat or upgrade.";

export const DISABLED_REASON: Record<string, string> = { SEAT_LIMIT: "Removed when the plan was downgraded", REMOVED: "Removed from the store" };
export const disabledText = (reason: string | null) => (reason ? (DISABLED_REASON[reason] ?? reason.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())) : "Removed from the store");

export const INVITATION_STATUS: Record<Invitation["status"], { text: string; tone: "info" | "warning" }> = { PENDING: { text: "Invited", tone: "info" }, EXPIRED: { text: "Invitation expired", tone: "warning" } };

/** Roles the actor may give: only the owner makes admins; nobody is made an owner. */
export function assignableRoles(actor: Role | null): InvitableRole[] {
  if (actor === "OWNER") return ["ADMIN", "ANALYST", "VIEWER"];
  return ["ANALYST", "VIEWER"];
}

/** Can the actor change or remove this member? Not themselves, not the owner, and only the owner changes an admin. */
export function canManageMember(actor: Role | null, actorUserId: string | null | undefined, target: Pick<TeamMember, "userId" | "role">): boolean {
  if (actor !== "OWNER" && actor !== "ADMIN") return false;
  if (target.userId === actorUserId) return false;
  if (target.role === "OWNER") return false;
  if (target.role === "ADMIN" && actor !== "OWNER") return false;
  return true;
}
export const canManageInvitation = (actor: Role | null, invitation: Pick<Invitation, "role">) => (actor === "OWNER" || actor === "ADMIN") && (invitation.role !== "ADMIN" || actor === "OWNER");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** What is wrong with an invitation, or null. */
export function validateInvite(email: string, existing: { email: string | null }[], pending: { email: string }[]): string | null {
  const e = email.trim().toLowerCase();
  if (!e) return "Enter an email address.";
  if (!EMAIL.test(e) || e.length > 254) return "Enter a valid email address.";
  if (existing.some((m) => m.email?.toLowerCase() === e)) return "That person is already on this store.";
  if (pending.some((i) => i.email.toLowerCase() === e)) return "That address already has a pending invitation. Resend it instead.";
  return null;
}

export const roleChoices = (actor: Role | null, current: Role): Role[] => (current === "OWNER" ? ["OWNER"] : (assignableRoles(actor) as Role[]));
export const inviteDone = (email: string, emailSent: boolean) => (emailSent ? `Invitation sent to ${email}. It lasts 7 days.` : `The invitation for ${email} was created and holds a seat, but the email did not go out. Resend it.`);
export { ROLE_LABEL };
