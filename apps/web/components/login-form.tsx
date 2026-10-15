"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Github, Loader2 } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/components/auth-provider";
import { api } from "@/lib/api";

export function LoginForm() {
  const { login, user } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotp] = useState("");
  const [error, setError] = useState(params.get("error") ? "OAuth sign-in could not be completed." : "");
  const [busy, setBusy] = useState(false);
  const inviteToken = params.get("invite") ?? "";

  useEffect(() => {
    if (inviteToken && !email) {
      api.get<any>(`/api/invitations/${encodeURIComponent(inviteToken)}`)
        .then((value) => setEmail(value.email || ""))
        .catch(() => undefined);
    }
  }, [inviteToken, email]);

  useEffect(() => {
    if (user && !inviteToken) {
      router.replace(user.onboarded ? "/dashboard" : "/onboarding");
    }
  }, [user, inviteToken, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const account = await login(email, password, totpCode || undefined);
      if (inviteToken) {
        const claimed = await api.post<any>(`/api/invitations/${encodeURIComponent(inviteToken)}/claim`);
        if (account.onboarded) {
          router.push(claimed.redirectTo);
        } else {
          sessionStorage.setItem("proof_invite_redirect", claimed.redirectTo);
          router.push(`/onboarding?next=${encodeURIComponent(claimed.redirectTo)}`);
        }
      } else {
        router.push(account.onboarded ? "/dashboard" : "/onboarding");
      }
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
          <h1>Sign in</h1>
          <p>Continue to your professional profile, rooms, network, and messages.</p>
        </div>

        {!inviteToken ? (
          <>
            <div className="oauth-grid">
              <a href="/api/auth/oauth/google" className="oauth-button">
                <span className="font-bold">G</span> Continue with Google
              </a>
              <a href="/api/auth/oauth/github" className="oauth-button">
                <Github size={17} /> Continue with GitHub
              </a>
            </div>
            <div className="auth-divider"><span>or use email</span></div>
          </>
        ) : (
          <div className="mb-5 rounded-md border p-3 text-xs leading-5 subtle-text" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
            Sign in with the invited email address to accept this invitation.
          </div>
        )}

        <form onSubmit={submit} className="auth-form">
          <div>
            <label className="label">Email</label>
            <input
              className="input"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div>
            <label className="label">Password</label>
            <input
              className="input"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          <div>
            <label className="label">
              Two-factor code <span className="label-optional">if enabled</span>
            </label>
            <input
              className="input"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={totpCode}
              onChange={(event) => setTotp(event.target.value.replace(/\D/g, ""))}
            />
          </div>

          {error && <div className="form-error">{error}</div>}

          <button disabled={busy} className="btn-primary auth-submit">
            {busy && <Loader2 className="animate-spin" size={15} />}
            Sign in
          </button>
        </form>

        <p className="auth-switch">
          New to Proof? <Link href={inviteToken ? `/register?invite=${encodeURIComponent(inviteToken)}` : "/register"}>Create a profile</Link>
        </p>
      </section>

      <footer className="auth-footer">Proof · Professional identity backed by work</footer>
    </main>
  );
}
