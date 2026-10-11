"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Logo } from "@/components/logo";
import { api, setAccessToken } from "@/lib/api";

export function OAuthCallbackClient() {
  const params = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const token = params.get("token");
    if (!token) {
      router.replace("/login?error=oauth");
      return;
    }

    setAccessToken(token);
    api
      .get<any>("/api/users/me")
      .then((me) => window.location.replace(me.onboardingCompletedAt ? "/dashboard" : "/onboarding"))
      .catch(() => router.replace("/login?error=oauth"));
  }, [params, router]);

  return (
    <main className="app-loading">
      <Logo />
      <span>Completing sign in…</span>
    </main>
  );
}
