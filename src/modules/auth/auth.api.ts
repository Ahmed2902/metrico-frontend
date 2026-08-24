import { sendRequest } from "@/shared/lib/api-core";
import { setAccessToken } from "./auth.store";

export type AuthUser = {
  id: string;
  email: string;
  name?: string | null;
};

export type AuthSession = {
  user: AuthUser;
  accessToken: string;
};

export type RegisterInput = {
  email: string;
  password: string;
  name?: string;
};

export type RegisterResult = {
  user: AuthUser;
  emailVerificationRequired: true;
  verificationEmailSent: boolean;
};

let csrfToken: string | null = null;
let csrfExpiresAt = 0;
let csrfPromise: Promise<string> | null = null;

async function getCsrfToken(force = false) {
  if (!force && csrfToken && csrfExpiresAt > Date.now()) return csrfToken;
  if (!csrfPromise) {
    csrfPromise = sendRequest<{ csrfToken: string }>("/v1/auth/csrf")
      .then((result) => {
        csrfToken = result.csrfToken;
        csrfExpiresAt = Date.now() + 90 * 60 * 1000;
        return result.csrfToken;
      })
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

async function csrfPost<T>(path: string) {
  const request = async (force = false) => {
    const token = await getCsrfToken(force);
    return sendRequest<T>(path, {
      method: "POST",
      headers: { "x-csrf-token": token },
    });
  };

  try {
    return await request();
  } catch (error) {
    const status = typeof error === "object" && error !== null && "status" in error ? Number((error as { status?: unknown }).status) : 0;
    const code = typeof error === "object" && error !== null && "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
    if (status === 403 && code === "CSRF_INVALID") {
      csrfToken = null;
      csrfExpiresAt = 0;
      return request(true);
    }
    throw error;
  }
}

export function register(input: RegisterInput) {
  return sendRequest<RegisterResult>("/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function login(email: string, password: string) {
  const result = await sendRequest<AuthSession>("/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setAccessToken(result.accessToken);
  return result;
}

export function verifyEmail(token: string) {
  return sendRequest<{ verified: true; user: AuthUser }>("/v1/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export function resendVerification(email: string) {
  return sendRequest<{ accepted: true }>("/v1/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function requestPasswordReset(email: string) {
  return sendRequest<{ accepted: true }>("/v1/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(token: string, password: string) {
  return sendRequest<{ reset: true }>("/v1/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

let refreshPromise: Promise<AuthSession> | null = null;

export async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = csrfPost<AuthSession>("/v1/auth/refresh")
      .then((result) => {
        setAccessToken(result.accessToken);
        return result;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function logout() {
  try {
    await csrfPost<void>("/v1/auth/logout");
  } finally {
    setAccessToken(null);
    csrfToken = null;
    csrfExpiresAt = 0;
  }
}
