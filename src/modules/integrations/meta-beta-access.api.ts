import { api } from "@/shared/lib/api";

export type MetaBetaStatus =
  | "PENDING"
  | "INVITATION_SENT"
  | "ACCEPTED"
  | "DECLINED_BLOCKED"
  | "WITHDRAWN"
  | "EXPIRED";

export type MetaBetaAccess = {
  mode: "manual_beta" | "self_serve";
  request: {
    status: MetaBetaStatus;
    identifierKind: "EMAIL" | "FACEBOOK_USER_ID";
    message: string;
    submittedAt: string;
    updatedAt: string;
  } | null;
  /** True only when the backend allows starting Meta OAuth now. */
  canConnect: boolean;
};

const path = (storeId: string, suffix = "") => `/v1/stores/${storeId}/integrations/meta/beta-access${suffix}`;

export function getMetaBetaAccess(storeId: string) {
  return api<MetaBetaAccess>(path(storeId));
}

export function submitMetaBetaAccess(storeId: string, input: { identifier: string; consent: boolean }) {
  return api<MetaBetaAccess>(path(storeId), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function withdrawMetaBetaAccess(storeId: string) {
  return api<MetaBetaAccess>(path(storeId, "/withdraw"), { method: "POST" });
}
