"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { ApiRequestError } from "@/shared/lib/api-core";
import { AuthFrame } from "./AuthFrame";
import { GoogleAuthOption } from "./GoogleAuthOption";

export function LoginForm({ nextPath = "/app/overview" }: { nextPath?: string }) {
  const router = useRouter();
  const { ready, user, login } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const safeNext = nextPath.startsWith("/app") ? nextPath : "/app/overview";

  useEffect(() => {
    if (ready && user) router.replace(safeNext);
  }, [ready, router, safeNext, user]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Do not let a password login race the one-time browser session bootstrap.
    // A stale bootstrap 401 must never be able to clear a brand-new login.
    if (!ready || submitting) return;

    setSubmitting(true);
    setError(null);
    setNeedsVerification(false);
    try {
      await login(email.trim(), password);
      router.replace(safeNext);
    } catch (requestError) {
      setNeedsVerification(requestError instanceof ApiRequestError && requestError.code === "EMAIL_NOT_VERIFIED");
      setError(requestError instanceof Error ? requestError.message : "Unable to sign in");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Merchant sign in"
      title="Welcome back."
      description="Sign in to continue to your Stride operations workspace."
    >
      <GoogleAuthOption mode="login" />
      <form className="auth-form" onSubmit={submit}>
        <label>
          <span>Email address</span>
          <input autoComplete="email" inputMode="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required />
        </label>
        <label>
          <span>Password</span>
          <input autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" required />
        </label>
        <div className="auth-field-hint"><Link href="/forgot-password">Forgot your password?</Link></div>
        {error ? <div className="auth-error" role="alert">{error}</div> : null}
        {needsVerification && email.trim() ? <div className="auth-field-hint"><Link href={`/auth/verify-email?email=${encodeURIComponent(email.trim())}`}>Resend verification email</Link></div> : null}
        <button className="auth-submit" type="submit" disabled={!ready || submitting}>{submitting ? "Signing in…" : "Sign in"}</button>
      </form>
      <p className="auth-switch">New to Stride? <Link href="/signup">Create your account</Link></p>
    </AuthFrame>
  );
}
