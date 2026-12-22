"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { AuthFrame } from "./AuthFrame";

export function GoogleCallbackScreen({ errorCode }: { errorCode?: string }) {
  const router = useRouter();
  const { ready, user } = useSession();
  const [sessionError, setSessionError] = useState<string | null>(null);
  const error = errorCode ? "Google sign-in did not finish. Please try again." : sessionError;

  useEffect(() => {
    if (errorCode || !ready) return;
    if (user) {
      router.replace("/app/overview");
      return;
    }
    setSessionError("Google was authorized, but Metrico could not restore the session. Please try again.");
  }, [errorCode, ready, router, user]);

  return (
    <AuthFrame
      eyebrow="Google sign in"
      title={error ? "Google sign-in needs attention." : "Connecting your account…"}
      description={error ? "Your provider credentials stay on the server. Retry the sign-in flow to create a fresh session." : "Google is authorized. Metrico is restoring your secure merchant session."}
    >
      {error ? (
        <>
          <div className="auth-error" role="alert">{error}</div>
          <Link className="auth-submit" href="/login">Return to sign in</Link>
        </>
      ) : (
        <div className="auth-oauth-state" role="status">
          <span className="auth-oauth-spinner" aria-hidden="true" />
          <div><strong>Finishing sign in</strong><p>Opening Operations as soon as your session is ready.</p></div>
        </div>
      )}
    </AuthFrame>
  );
}
