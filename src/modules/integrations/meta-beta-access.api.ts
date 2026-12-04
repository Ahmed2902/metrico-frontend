import { api } from "@/shared/lib/api";

/** Set by Metrico by hand once the merchant has been added as a Meta tester. */
export type MetaBetaStatus = "PENDING" | "ACCEPTED" | "DECLINED";

export type MetaBetaAccess = {
  mode: "manual_beta" | "self_serve";
  request: {
    status: MetaBetaStatus;
    /** The merchant's own entry, shown back to them so a typo is easy to spot. */
    facebookId: string | null;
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

export function submitMetaBetaAccess(storeId: string, input: { facebookId: string; consent: boolean }) {
  return api<MetaBetaAccess>(path(storeId), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}
