"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/components/auth-provider";

export default function Register() {
  const { register, user } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) router.replace(user.onboarded ? "/dashboard" : "/onboarding");
  }, [user, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await register(form.name, form.email, form.password);
      router.push("/onboarding");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Registration failed");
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
          <h1>Create your profile</h1>
          <p>Start with the basics. Your work history and performance record grow as you use Proof.</p>
        </div>

        <form onSubmit={submit} className="auth-form mt-6">
          <div>
            <label className="label">Full name</label>
            <input
              className="input"
              required
              minLength={2}
              autoComplete="name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </div>

          <div>
            <label className="label">Email</label>
            <input
              className="input"
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </div>

          <div>
            <label className="label">Password</label>
            <input
              className="input"
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
            />
            <p className="field-help mt-1.5">At least 10 characters with uppercase, lowercase, and a number.</p>
          </div>

          {error && <div className="form-error">{error}</div>}

          <button disabled={busy} className="btn-primary auth-submit">
            {busy && <Loader2 className="animate-spin" size={15} />}
            Create profile
          </button>
        </form>

        <p className="terms-copy mt-4">
          By creating an account, you agree to use Proof as a professional identity and collaboration platform.
        </p>
        <p className="auth-switch">
          Already have an account? <Link href="/login">Sign in</Link>
        </p>
      </section>

      <footer className="auth-footer">Proof · Professional identity backed by work</footer>
    </main>
  );
}
