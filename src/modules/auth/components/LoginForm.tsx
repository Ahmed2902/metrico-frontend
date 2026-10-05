"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { devStandaloneAuthEnabled } from "@/modules/session/dev-session";
import { useSession } from "@/modules/session/SessionProvider";
import { ApiRequestError } from "@/shared/lib/api-core";
import { AuthFrame } from "./AuthFrame";
import { GoogleAuthOption } from "./GoogleAuthOption";

export function LoginForm({ nextPath = "/app/overview" }: { nextPath?: string }) {
  const router = useRouter();
  const { ready, user, login } = useSession();
  const developmentAuth = devStandaloneAuthEnabled();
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
      eyebrow={developmentAuth ? "Local development" : "Merchant sign in"}
      title={developmentAuth ? "Open the local Metrico workspace." : "Welcome back."}
      description={developmentAuth
        ? "Use an existing local legacy account to inspect the real dashboard outside Shopify Admin. This path only exists when the development bridge is explicitly enabled."
        : "Sign in to continue to your Metrico operations workspace."}
    >
      {developmentAuth ? (
        <div className="auth-field-hint" role="note">
          Backend development must also run with <strong>LEGACY_MERCHANT_AUTH_ENABLED=true</strong>.
        </div>
      ) : <GoogleAuthOption mode="login" />}
      <form className="auth-form" onSubmit={submit}>
        <label>
          <span>Email address</span>
          <input autoComplete="email" inputMode="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required />
        </label>
        <label>
          <span>Password</span>
          <input autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" required />
        </label>
        {!developmentAuth ? <div className="auth-field-hint"><Link href="/forgot-password">Forgot your password?</Link></div> : null}
        {error ? <div className="auth-error" role="alert">{error}</div> : null}
        {needsVerification && email.trim() ? <div className="auth-field-hint"><Link href={`/auth/verify-email?email=${encodeURIComponent(email.trim())}`}>Resend verification email</Link></div> : null}
        <button className="auth-submit" type="submit" disabled={!ready || submitting}>{submitting ? "Signing in…" : developmentAuth ? "Open local workspace" : "Sign in"}</button>
      </form>
      {developmentAuth
        ? <p className="auth-switch">Production merchant access still uses Shopify App Bridge only.</p>
        : <p className="auth-switch">New to Metrico? <Link href="/signup">Create your account</Link></p>}
    </AuthFrame>
  );
}
