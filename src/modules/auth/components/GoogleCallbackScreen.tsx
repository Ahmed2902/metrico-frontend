"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { refreshAccessToken } from "../auth.api";
import { consumeGoogleNextPath } from "./GoogleAuthOption";
import { AuthFrame } from "./AuthFrame";

export function GoogleCallbackScreen({ status, errorCode }: { status?: string; errorCode?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "success") {
      setError(errorCode ? `Google sign-in failed: ${errorCode}` : "Google sign-in was not completed.");
      return;
    }
    let active = true;
    void refreshAccessToken()
      .then(() => {
        if (!active) return;
        router.replace(consumeGoogleNextPath());
        router.refresh();
      })
      .catch((requestError) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Unable to create the Stride session.");
      });
    return () => { active = false; };
  }, [errorCode, router, status]);

  return (
    <AuthFrame eyebrow="Google sign in" title={error ? "Google sign-in needs attention." : "Finishing sign in…"} description={error ? "No provider token is stored in the browser. You can retry the OAuth flow safely." : "Google is authorized. Stride is exchanging the refresh session for a short-lived app access token."}>
      {error ? <><div className="auth-error" role="alert">{error}</div><Link className="auth-submit" href="/login">Back to sign in</Link></> : <div className="auth-field-hint" role="status">Creating your authenticated workspace session…</div>}
    </AuthFrame>
  );
}
