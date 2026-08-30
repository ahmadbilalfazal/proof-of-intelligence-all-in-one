"use client";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { setAccessToken } from "@/lib/api";
export function OAuthCallbackClient() {
  const params = useSearchParams();
  const router = useRouter();
  useEffect(() => {
    const token = params.get("token");
    if (token) {
      setAccessToken(token);
      router.replace("/dashboard");
    } else {
      router.replace("/login?error=oauth");
    }
  }, [params, router]);
  return <main className="grid min-h-screen place-items-center text-sm text-zinc-500">Completing secure sign-in…</main>;
}
