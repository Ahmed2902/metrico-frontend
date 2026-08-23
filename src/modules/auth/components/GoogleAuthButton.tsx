"use client";

import { trackProductEvent } from "@/shared/lib/analytics";

export function GoogleAuthButton({ mode, nextPath }: { mode: "login" | "signup"; nextPath?: string }) {
  const configuredUrl = process.env.NEXT_PUBLIC_GOOGLE_AUTH_URL;
  const safeNext = nextPath?.startsWith("/app") ? nextPath : mode === "signup" ? "/app/integrations?onboarding=1" : "/app/overview";

  if (!configuredUrl) {
    return (
      <button className="auth-google" type="button" disabled title="Configure NEXT_PUBLIC_GOOGLE_AUTH_URL to enable Google OAuth">
        <GoogleMark /> Continue with Google
      </button>
    );
  }

  const separator = configuredUrl.includes("?") ? "&" : "?";
  const href = `${configuredUrl}${separator}next=${encodeURIComponent(safeNext)}`;

  return (
    <a className="auth-google" href={href} onClick={() => trackProductEvent("auth_google_started", { mode })}>
      <GoogleMark /> Continue with Google
    </a>
  );
}

function GoogleMark() {
  return <span className="auth-google-mark" aria-hidden="true">G</span>;
}
