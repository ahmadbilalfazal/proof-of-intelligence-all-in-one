"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness, Building2, CalendarClock, Loader2, Mail, Video } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/components/auth-provider";
import { api } from "@/lib/api";

function label(kind: string) {
  if (kind === "COMPANY_MEMBER") return "Company workspace invitation";
  if (kind === "ROOM") return "Private Proof Session invitation";
  if (kind === "JOB") return "Job opportunity invitation";
  return "Proof invitation";
}

export default function InvitationPage() {
  const { token } = useParams<{ token: string }>();
  const { user, loading } = useAuth();
  const router = useRouter();

  const { data: invitation, isLoading, error } = useQuery({
    queryKey: ["invitation", token],
    queryFn: () => api.get<any>(`/api/invitations/${encodeURIComponent(token)}`),
    enabled: Boolean(token),
  });

  const claim = useMutation({
    mutationFn: () => api.post<any>(`/api/invitations/${encodeURIComponent(token)}/claim`),
    onSuccess: (result) => {
      if (user && !user.onboarded) {
        sessionStorage.setItem("proof_invite_redirect", result.redirectTo);
        router.push(`/onboarding?next=${encodeURIComponent(result.redirectTo)}`);
      } else {
        router.push(result.redirectTo);
      }
    },
  });

  const icon =
    invitation?.kind === "COMPANY_MEMBER" ? Building2 :
    invitation?.kind === "JOB" ? BriefcaseBusiness :
    Video;

  const Icon = icon;

  return (
    <main className="auth-page">
      <header className="auth-header">
        <Logo />
        <ThemeToggle compact />
      </header>

      <section className="auth-card !max-w-[560px]">
        {isLoading ? (
          <div className="py-10 text-center text-sm subtle-text">Opening invitation…</div>
        ) : error || !invitation ? (
          <div className="py-6 text-center">
            <div className="text-lg font-semibold">Invitation not found</div>
            <p className="mt-2 text-sm subtle-text">This link may be invalid or no longer available.</p>
            <Link href="/" className="btn-secondary mt-5">Go to Proof</Link>
          </div>
        ) : (
          <>
            <div className="mb-5 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-md border" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
                <Icon size={20} />
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[.08em] subtle-text">{label(invitation.kind)}</div>
                <div className="mt-1 text-sm font-semibold">From {invitation.inviter.name}</div>
              </div>
            </div>

            {invitation.kind === "COMPANY_MEMBER" && invitation.company && (
              <div>
                <h1 className="text-2xl font-bold tracking-[-0.035em]">Join {invitation.company.name}</h1>
                <p className="mt-2 text-sm leading-6 subtle-text">
                  You’ve been invited to the company workspace as {(invitation.role || "MEMBER").replaceAll("_", " ").toLowerCase()}.
                </p>
              </div>
            )}

            {invitation.kind === "JOB" && invitation.job && (
              <div>
                <h1 className="text-2xl font-bold tracking-[-0.035em]">{invitation.job.title}</h1>
                <p className="mt-2 text-sm leading-6 subtle-text">
                  {invitation.job.company.name} invited you to review this opportunity in {invitation.job.location}.
                </p>
              </div>
            )}

            {invitation.kind === "ROOM" && invitation.room && (
              <div>
                <h1 className="text-2xl font-bold tracking-[-0.035em]">{invitation.room.title}</h1>
                <p className="mt-2 text-sm leading-6 subtle-text">
                  You’ve been invited to a private Proof Session.
                </p>
                {invitation.room.startedAt && (
                  <div className="mt-3 flex items-center gap-2 rounded-md border px-3 py-2 text-xs" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
                    <CalendarClock size={14} />
                    {new Date(invitation.room.startedAt).toLocaleString()}
                  </div>
                )}
              </div>
            )}

            {invitation.message && (
              <div className="mt-5 rounded-md border p-3 text-xs leading-5 subtle-text" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
                {invitation.message}
              </div>
            )}

            <div className="mt-5 flex items-center gap-2 text-xs subtle-text">
              <Mail size={13} />
              Sent to <strong className="text-[var(--ink)]">{invitation.email}</strong>
            </div>

            {invitation.state !== "ACTIVE" ? (
              <div className="form-error mt-5">
                This invitation is {String(invitation.state).toLowerCase()} and can no longer be accepted.
              </div>
            ) : loading ? (
              <div className="mt-6 text-sm subtle-text">Checking your account…</div>
            ) : user ? (
              <>
                {user.email.toLowerCase() !== invitation.email.toLowerCase() && (
                  <div className="form-error mt-5">
                    You’re signed in as {user.email}. This invitation belongs to {invitation.email}.
                  </div>
                )}
                {claim.error && <div className="form-error mt-5">{claim.error.message}</div>}
                <button
                  type="button"
                  disabled={claim.isPending || user.email.toLowerCase() !== invitation.email.toLowerCase()}
                  onClick={() => claim.mutate()}
                  className="btn-primary mt-6 w-full"
                >
                  {claim.isPending && <Loader2 size={15} className="animate-spin" />}
                  Accept invitation
                </button>
              </>
            ) : (
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                <Link
                  href={`/register?invite=${encodeURIComponent(token)}`}
                  className="btn-primary justify-center"
                >
                  Create Proof profile
                </Link>
                <Link
                  href={`/login?invite=${encodeURIComponent(token)}`}
                  className="btn-secondary justify-center"
                >
                  Sign in
                </Link>
              </div>
            )}

            <p className="mt-4 text-[10px] leading-4 subtle-text">
              Invitation expires {new Date(invitation.expiresAt).toLocaleString()}.
            </p>
          </>
        )}
      </section>
    </main>
  );
}
