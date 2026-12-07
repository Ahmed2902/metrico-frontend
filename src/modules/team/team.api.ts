import { api } from "@/shared/lib/api";

/* Team members, invitations and seats (backend AHM-226): /v1/stores/:storeId/members and /team.
   Owner and Admin see and change the team; everyone can read who is on the store. */

export type Role = "OWNER" | "ADMIN" | "ANALYST" | "VIEWER";
export type InvitableRole = "ADMIN" | "ANALYST" | "VIEWER";
export type StoreMember = { userId: string; name: string | null; email: string | null; role: Role };
export type TeamMember = StoreMember & { status: "ACTIVE" | "DISABLED"; disabledReason: string | null; lastSeenAt: string | null; joinedAt: string | null };
export type Invitation = { id: string; email: string; role: InvitableRole; status: "PENDING" | "EXPIRED"; expiresAt: string; invitedAt: string; lastSentAt: string | null };
export type Seats = { plan: string | null; limit: number | null; used: number; members: number; invited: number; available: number | null; overLimit: boolean };
export type Team = { members: TeamMember[]; invitations: Invitation[]; seats: Seats };

const base = (storeId: string) => `/v1/stores/${storeId}`;
const json = (method: string, body?: unknown) => ({ method, headers: { "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const enc = encodeURIComponent;

export const listMembers = (storeId: string) => api<{ members: StoreMember[] }>(`${base(storeId)}/members`);
export const getTeam = (storeId: string) => api<Team>(`${base(storeId)}/team`);
export const inviteMember = (storeId: string, input: { email: string; role: InvitableRole }) => api<{ invitation: Invitation; emailSent: boolean }>(`${base(storeId)}/team/invitations`, json("POST", input));
export const resendInvitation = (storeId: string, id: string) => api<{ invitation?: Invitation; emailSent?: boolean }>(`${base(storeId)}/team/invitations/${enc(id)}/resend`, json("POST"));
export const cancelInvitation = (storeId: string, id: string) => api<unknown>(`${base(storeId)}/team/invitations/${enc(id)}`, json("DELETE"));
export const changeMemberRole = (storeId: string, userId: string, role: Role) => api<unknown>(`${base(storeId)}/team/members/${enc(userId)}`, json("PATCH", { role }));
export const removeMember = (storeId: string, userId: string) => api<unknown>(`${base(storeId)}/team/members/${enc(userId)}`, json("DELETE"));
export const restoreMember = (storeId: string, userId: string, role?: Role) => api<unknown>(`${base(storeId)}/team/members/${enc(userId)}/restore`, json("POST", role ? { role } : {}));
export const keepSeats = (storeId: string, keepUserIds: string[]) => api<unknown>(`${base(storeId)}/team/seats`, json("POST", { keepUserIds }));

type ErrorLike = { status?: number; code?: string; message?: string };
const REASONS: Record<string, string> = {
  OWNER_REQUIRED: "Only the owner can make, change or remove an admin.",
  OWNER_PROTECTED: "The Shopify account owner cannot be changed or removed.",
  SELF_CHANGE: "You cannot change or remove yourself.",
  ALREADY_MEMBER: "That person is already on this store.",
  MEMBER_DISABLED: "That person was removed. Restore them instead of inviting them again.",
  INVITATION_EXISTS: "That address already has a pending invitation. Resend it instead.",
};
/** The server's messages are written for merchants and are shown as they are; a few known codes get a fixed sentence when the server gave none. */
export function teamErrorText(e: unknown): string {
  const x: ErrorLike = e && typeof e === "object" ? (e as ErrorLike) : {};
  if (x.code === "SEAT_LIMIT_REACHED") return x.message || "There is no free seat. Remove someone, cancel an invitation, or upgrade your plan.";
  if (x.message && x.code && x.code !== "FORBIDDEN") return x.message;
  if (x.code && REASONS[x.code]) return REASONS[x.code]!;
  if (x.status === 403) return "Only owners and admins can change the team.";
  if (x.status === 429) return "Too many requests. Try again in a minute.";
  return x.message || "Something went wrong. Try again.";
}
export const isForbidden = (e: unknown) => (e as ErrorLike | null)?.status === 403;
