"use client";

import Link from "next/link";
import { useState } from "react";
import { resetPassword } from "../auth.api";
import { AuthFrame } from "./AuthFrame";

export function ResetPasswordForm({ token }: { token?: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError("This password-reset link is missing its token.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword(token, password);
      setComplete(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to reset password");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFrame eyebrow="Password recovery" title={complete ? "Password updated." : "Choose a new password."} description={complete ? "Existing refresh sessions were revoked. Sign in again with your new password." : "Use at least 10 characters. The reset link is single-use and expires after 30 minutes."}>
      {complete ? (
        <Link className="auth-submit" href="/login">Continue to sign in</Link>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          <label><span>New password</span><input autoComplete="new-password" minLength={10} maxLength={200} type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          <label><span>Confirm password</span><input autoComplete="new-password" minLength={10} maxLength={200} type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} required /></label>
          {error ? <div className="auth-error" role="alert">{error}</div> : null}
          <button className="auth-submit" type="submit" disabled={submitting || !token}>{submitting ? "Updating…" : "Reset password"}</button>
          {!token ? <p className="auth-switch"><Link href="/forgot-password">Request a new reset link</Link></p> : null}
        </form>
      )}
    </AuthFrame>
  );
}
