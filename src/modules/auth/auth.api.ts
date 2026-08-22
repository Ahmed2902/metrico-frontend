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

export async function register(input: RegisterInput) {
  const result = await sendRequest<AuthSession>("/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
  setAccessToken(result.accessToken);
  return result;
}

export async function login(email: string, password: string) {
  const result = await sendRequest<AuthSession>("/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setAccessToken(result.accessToken);
  return result;
}

let refreshPromise: Promise<AuthSession> | null = null;

export async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = sendRequest<AuthSession>("/v1/auth/refresh", { method: "POST" })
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
    await sendRequest<void>("/v1/auth/logout", { method: "POST" });
  } finally {
    setAccessToken(null);
  }
}
