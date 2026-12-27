/* Store roles and what each may do. This mirrors the backend table (docs/ROLES_AND_CAPABILITIES.md); the server is the one that enforces it, and refuses with 403.
   The screen uses this only to hide or disable controls a role cannot use. Unknown roles may try (the server decides), and a token from before the roles were
   extended may still say MEMBER: that is an Analyst. */

import { demoDataOn } from "@/shared/lib/demo-guard";

export type Role = "OWNER" | "ADMIN" | "ANALYST" | "VIEWER";
export const ROLES: Role[] = ["OWNER", "ADMIN", "ANALYST", "VIEWER"];
export const ROLE_LABEL: Record<Role, string> = { OWNER: "Owner", ADMIN: "Admin", ANALYST: "Analyst", VIEWER: "Viewer" };
export const ROLE_HELP: Record<Role, string> = {
  OWNER: "The Shopify account owner. Can do everything, including managing admins and seats.",
  ADMIN: "Can manage connections, costs, settings, billing and the team (except other admins).",
  ANALYST: "Can read everything, export, create reports and share views with the team. Cannot change costs, settings or connections.",
  VIEWER: "Read-only. Cannot see costs, exports or share anything.",
};

export type Capability = "viewStore" | "viewMoney" | "exportData" | "createReports" | "shareReports" | "shareViews" | "manageSharedViews" | "editCosts" | "editSettings" | "manageConnections" | "manageBilling" | "manageTeam" | "manageAiConnections" | "manageFeatureFlags" | "manageAdmins" | "manageSeats" | "viewAudit";
const ADMINS: Capability[] = ["viewStore", "viewMoney", "exportData", "createReports", "shareReports", "shareViews", "manageSharedViews", "editCosts", "editSettings", "manageConnections", "manageBilling", "manageTeam", "manageAiConnections", "manageFeatureFlags", "viewAudit"];
const TABLE: Record<Role, Capability[]> = {
  OWNER: [...ADMINS, "manageAdmins", "manageSeats"],
  ADMIN: ADMINS,
  ANALYST: ["viewStore", "viewMoney", "exportData", "createReports", "shareViews"],
  VIEWER: ["viewStore"],
};

/** Files are made from the real store, and connections are the real store's, so the demo has neither, whoever is looking. Its other controls are there to be seen, disabled where they are drawn. */
const NOT_IN_DEMO: Capability[] = ["exportData", "manageConnections"];
/** Why a control is locked. */
export const lockedReason = (reason = "Only owners and admins can change this.") => (demoDataOn() ? "Demo data cannot be changed." : reason);

/** The role as one of the four, or null when it is not one of them. MEMBER (an older token) is an Analyst. */
export function normalizeRole(role: string | null | undefined): Role | null {
  if (!role) return null;
  const r = role.toUpperCase();
  if (r === "MEMBER") return "ANALYST";
  return (ROLES as string[]).includes(r) ? (r as Role) : null;
}
/** Can this role use the capability? An unknown or missing role may try: the server decides. */
export function can(role: string | null | undefined, capability: Capability): boolean {
  if (demoDataOn() && NOT_IN_DEMO.includes(capability)) return false;
  const r = normalizeRole(role);
  return r === null ? true : TABLE[r].includes(capability);
}
