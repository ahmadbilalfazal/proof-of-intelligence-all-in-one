import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="app-loading">Opening sign in…</main>}>
      <LoginForm />
    </Suspense>
  );
}
