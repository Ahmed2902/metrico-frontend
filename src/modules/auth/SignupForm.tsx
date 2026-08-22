"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { register } from "./auth.api";

export function SignupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  return (
    <main className="auth-gate">
      <div className="auth-card">
        <Link className="control-brand" href="/">
          <span className="brand-bars" aria-hidden="true"><i /><i /><i /></span>
          <span>Northstar</span>
        </Link>
        <span className="page-eyebrow">CREATE ACCOUNT</span>
        <h1>Start your commerce intelligence workspace.</h1>
        <p>Create the owner account first. Shopify connection happens after signup.</p>
        <form onSubmit={async (event) => {
          event.preventDefault();
          setSubmitting(true);
          setError(null);
          try {
            await register({ name: name.trim() || undefined, email, password });
            router.push("/app/overview");
          } catch (signupError) {
            setError(signupError instanceof Error ? signupError.message : "Signup failed");
          } finally {
            setSubmitting(false);
          }
        }}>
          <label>Name<input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" /></label>
          <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label>
          <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={10} required /></label>
          <small>Use at least 10 characters.</small>
          {error ? <div className="inline-error">{error}</div> : null}
          <button className="primary" type="submit" disabled={submitting}>{submitting ? "Creating account…" : "Create account"}</button>
        </form>
        <p className="auth-switch">Already have an account? <Link href="/app/overview">Sign in</Link></p>
      </div>
    </main>
  );
}
