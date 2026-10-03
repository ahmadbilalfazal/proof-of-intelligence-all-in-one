"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Github, Loader2 } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/components/auth-provider";

export function LoginForm() {
  const { login, user } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotp] = useState("");
  const [error, setError] = useState(params.get("error") ? "OAuth sign-in could not be completed." : "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) router.replace("/dashboard");
  }, [user, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email, password, totpCode || undefined);
      router.push("/dashboard");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <header className="auth-header">
        <Logo />
        <ThemeToggle compact />
      </header>
      <section className="auth-card">
        <div className="auth-heading">
          <h1>Welcome back</h1>
          <p>Sign in to your Proof account.</p>
        </div>

        <div className="oauth-grid">
          <a href="/api/auth/oauth/google" className="oauth-button">G <span>Continue with Google</span></a>
          <a href="/api/auth/oauth/github" className="oauth-button"><Github size={18} /> <span>Continue with GitHub</span></a>
        </div>

        <div className="auth-divider"><span>or</span></div>

        <form onSubmit={submit} className="auth-form">
          <div>
            <label className="label">Email</label>
            <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <div className="label-row">
              <label className="label">Password</label>
            </div>
            <input className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div>
            <label className="label">Two-factor code <span className="label-optional">optional</span></label>
            <input className="input" inputMode="numeric" maxLength={6} placeholder="000000" value={totpCode} onChange={(e) => setTotp(e.target.value.replace(/\D/g, ""))} />
          </div>
          {error && <div className="form-error">{error}</div>}
          <button disabled={busy} className="btn-primary auth-submit">
            {busy && <Loader2 className="animate-spin" size={16} />}
            Sign in
          </button>
        </form>

        <p className="auth-switch">New to Proof? <Link href="/register">Create an account</Link></p>
      </section>
      <footer className="auth-footer">Professional identity built around demonstrated work.</footer>
    </main>
  );
}
