import { Suspense } from "react";
import { OAuthCallbackClient } from "@/components/oauth-callback";

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={<main className="app-loading">Completing sign in…</main>}>
      <OAuthCallbackClient />
    </Suspense>
  );
}
