"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { register } from "../auth.api";
import { AuthFrame } from "./AuthFrame";
import { GoogleAuthOption } from "./GoogleAuthOption";

export function SignupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const normalizedEmail = email.trim();
      const result = await register({ name: name.trim() || undefined, email: normalizedEmail, password });
      const params = new URLSearchParams({ email: normalizedEmail });
      if (!result.verificationEmailSent) params.set("delivery", "failed");
      router.replace(`/auth/verify-email?${params.toString()}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to create account");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Create merchant account"
      title="Connect your store. See the whole decision."
      description="Create the owner account first. Verify your email, then connect Shopify and your paid-demand sources."
    >
      <GoogleAuthOption mode="signup" />
      <form className="auth-form" onSubmit={submit}>
        <label><span>Name</span><input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" /></label>
        <label><span>Email address</span><input autoComplete="email" inputMode="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required /></label>
        <label><span>Password</span><input autoComplete="new-password" minLength={10} maxLength={200} type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 10 characters" required /></label>
        <div className="auth-field-hint">Minimum 10 characters. Email verification is required before password sign-in.</div>
        {error ? <div className="auth-error" role="alert">{error}</div> : null}
        <button className="auth-submit" type="submit" disabled={submitting}>{submitting ? "Creating account…" : "Create account"}</button>
      </form>
      <p className="auth-consent">By creating an account, you agree to the <Link href="/terms">Terms of Service</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
      <p className="auth-switch">Already have an account? <Link href="/login">Sign in</Link></p>
    </AuthFrame>
  );
}
