import { Suspense } from "react";
import { OAuthCallbackClient } from "@/components/oauth-callback";
export default function OAuthCallbackPage() {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center text-sm text-zinc-500">Completing secure sign-in…</main>}><OAuthCallbackClient/></Suspense>;
}
