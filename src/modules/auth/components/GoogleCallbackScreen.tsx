"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { AuthFrame } from "./AuthFrame";

export function GoogleCallbackScreen({ status, errorCode }: { status?: string; errorCode?: string }) {
  const router = useRouter();
  const { ready, user } = useSession();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "success") {
      setError(errorCode ? `Google sign-in failed: ${errorCode}` : "Google sign-in was not completed.");
      return;
    }
    if (!ready) return;
    if (user) {
      router.replace("/app/overview");
      return;
    }
    setError("Google was authorized, but Stride could not restore the session. Please try again.");
  }, [errorCode, ready, router, status, user]);

  return (
    <AuthFrame
      eyebrow="Google sign in"
      title={error ? "Google sign-in needs attention." : "Connecting your account…"}
      description={error ? "Your provider credentials stay on the server. Retry the sign-in flow to create a fresh session." : "Google is authorized. Stride is restoring your secure merchant session."}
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
