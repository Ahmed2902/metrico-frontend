"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { resendVerification, verifyEmail } from "../auth.api";
import { AuthFrame } from "./AuthFrame";

export function VerifyEmailScreen({ token, email, deliveryFailed = false }: { token?: string; email?: string; deliveryFailed?: boolean }) {
  const [status, setStatus] = useState<"idle" | "verifying" | "verified" | "error">(token ? "verifying" : "idle");
  const [message, setMessage] = useState<string | null>(deliveryFailed ? "The first verification email could not be delivered. You can retry below." : null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    void verifyEmail(token)
      .then(() => {
        if (active) {
          setStatus("verified");
          setMessage("Your email is verified. You can sign in now.");
        }
      })
      .catch((error) => {
        if (active) {
          setStatus("error");
          setMessage(error instanceof Error ? error.message : "This verification link is invalid or expired.");
        }
      });
    return () => { active = false; };
  }, [token]);

  async function resend() {
    if (!email) return;
    setResending(true);
    setMessage(null);
    try {
      await resendVerification(email);
      setMessage("If this account still needs verification, a fresh email has been requested. Check your inbox and spam folder.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to request another verification email.");
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Email verification"
      title={status === "verified" ? "Email verified." : token ? "Verifying your email…" : "Check your inbox."}
      description={status === "verified" ? "Your password account is ready to sign in." : "Metrico requires verified email ownership before creating a password session."}
    >
      {status === "verifying" ? <div className="auth-field-hint">Validating the one-time verification link…</div> : null}
      {message ? <div className={status === "error" || deliveryFailed ? "auth-error" : "auth-field-hint"} role="status">{message}</div> : null}
      {status === "verified" ? <Link className="auth-submit" href="/login">Continue to sign in</Link> : null}
      {!token && email ? (
        <button className="auth-submit" type="button" disabled={resending} onClick={() => void resend()}>{resending ? "Requesting…" : "Resend verification email"}</button>
      ) : null}
      {status === "error" && email ? (
        <button className="auth-submit" type="button" disabled={resending} onClick={() => void resend()}>{resending ? "Requesting…" : "Request a new verification link"}</button>
      ) : null}
      <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>
    </AuthFrame>
  );
}
