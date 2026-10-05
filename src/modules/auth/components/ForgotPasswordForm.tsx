"use client";

import Link from "next/link";
import { useState } from "react";
import { requestPasswordReset } from "../auth.api";
import { AuthFrame } from "./AuthFrame";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await requestPasswordReset(email.trim());
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to request a reset link");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFrame eyebrow="Password recovery" title="Reset your password." description="Enter your account email. For privacy, Metrico returns the same result whether or not an account exists.">
      {submitted ? (
        <>
          <div className="auth-field-hint" role="status">If an eligible account exists for that address, a password-reset email has been requested. The link expires in 30 minutes.</div>
          <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>
        </>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          <label><span>Email address</span><input autoComplete="email" inputMode="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required /></label>
          {error ? <div className="auth-error" role="alert">{error}</div> : null}
          <button className="auth-submit" type="submit" disabled={submitting}>{submitting ? "Requesting…" : "Send reset link"}</button>
          <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>
        </form>
      )}
    </AuthFrame>
  );
}
