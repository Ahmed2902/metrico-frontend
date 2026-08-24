"use client";

import { API_BASE_URL } from "@/shared/lib/api-url";
import { trackProductEvent } from "@/shared/lib/analytics";

const GOOGLE_NEXT_KEY = "stride-google-auth-next";

export function GoogleAuthOption({ mode, nextPath }: { mode: "login" | "signup"; nextPath?: string }) {
  const safeNext = nextPath?.startsWith("/app")
    ? nextPath
    : mode === "signup"
      ? "/app/integrations?onboarding=1"
      : "/app/overview";
  const href = `${API_BASE_URL}/v1/auth/google/start`;

  return (
    <div className="auth-google-option">
      <a
        className="auth-google"
        href={href}
        onClick={() => {
          if (typeof window !== "undefined") window.sessionStorage.setItem(GOOGLE_NEXT_KEY, safeNext);
          trackProductEvent("auth_google_started", { mode });
        }}
      >
        <GoogleMark />
        <span>Continue with Google</span>
      </a>
      <div className="auth-divider"><span>or continue with email</span></div>
    </div>
  );
}

export function consumeGoogleNextPath() {
  if (typeof window === "undefined") return "/app/overview";
  const value = window.sessionStorage.getItem(GOOGLE_NEXT_KEY);
  window.sessionStorage.removeItem(GOOGLE_NEXT_KEY);
  return value?.startsWith("/app") ? value : "/app/overview";
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M21.6 12.23c0-.71-.06-1.4-.19-2.07H12v3.91h5.38a4.6 4.6 0 0 1-2 3.02v2.54h3.24c1.9-1.75 2.98-4.33 2.98-7.4Z" />
      <path fill="currentColor" opacity=".78" d="M12 22c2.7 0 4.97-.9 6.62-2.43l-3.24-2.54c-.9.6-2.04.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.05v2.62A10 10 0 0 0 12 22Z" />
      <path fill="currentColor" opacity=".56" d="M6.39 13.86A6.02 6.02 0 0 1 6.08 12c0-.65.11-1.28.31-1.86V7.52H3.05A10 10 0 0 0 2 12c0 1.61.39 3.13 1.05 4.48l3.34-2.62Z" />
      <path fill="currentColor" opacity=".9" d="M12 6.01c1.47 0 2.79.5 3.82 1.5l2.87-2.87A9.63 9.63 0 0 0 12 2a10 10 0 0 0-8.95 5.52l3.34 2.62C7.18 7.77 9.39 6.01 12 6.01Z" />
    </svg>
  );
}
