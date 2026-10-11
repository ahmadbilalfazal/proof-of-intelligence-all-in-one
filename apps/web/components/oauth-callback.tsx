"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Logo } from "@/components/logo";
import { api, setAccessToken } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";

export function OAuthCallbackClient() {
  const params = useSearchParams();
  const router = useRouter();
  const { refresh } = useAuth();

  useEffect(() => {
    const token = params.get("token");
    if (!token) {
      router.replace("/login?error=oauth");
      return;
    }

    setAccessToken(token);
    api
      .get<any>("/api/users/me")
      .then(async (me) => {
        await refresh();
        router.replace(me.onboardingCompletedAt ? "/dashboard" : "/onboarding");
      })
      .catch(() => router.replace("/login?error=oauth"));
  }, [params, router, refresh]);

  return (
    <main className="app-loading">
      <Logo />
      <span>Completing sign in…</span>
    </main>
  );
}
