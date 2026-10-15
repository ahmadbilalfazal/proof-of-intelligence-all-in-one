"use client";

import { FormEvent, KeyboardEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  Check,
  GraduationCap,
  Loader2,
  Network,
  Search,
  Sparkles,
  Trophy,
  UserRound,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar } from "@/components/ui";
import { useAuth } from "@/components/auth-provider";
import { api } from "@/lib/api";

const industries = [
  "Software & Technology",
  "Artificial Intelligence",
  "Data & Analytics",
  "Design",
  "Finance",
  "Consulting",
  "Healthcare",
  "Education",
  "Human Resources",
  "Sales",
  "Marketing",
  "Legal",
  "Engineering",
  "Research",
  "Media & Entertainment",
  "Manufacturing",
  "Retail",
  "Government",
  "Nonprofit",
  "Other",
];

const intents = [
  { value: "BUILD_PROFILE", label: "Build my professional identity", icon: UserRound },
  { value: "OPEN_TO_WORK", label: "Find new opportunities", icon: Search },
  { value: "NETWORK", label: "Meet and work with professionals", icon: Network },
  { value: "CHALLENGES", label: "Take part in challenges", icon: Trophy },
  { value: "HIRE", label: "Hire or evaluate people", icon: BriefcaseBusiness },
  { value: "REPRESENT_COMPANY", label: "Represent my company", icon: Building2 },
];

export default function OnboardingPage() {
  const { user, loading, refresh } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [skillDraft, setSkillDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    headline: "",
    avatarUrl: "",
    location: "",
    country: "",
    industry: "",
    currentTitle: "",
    currentCompany: "",
    isStudent: false,
    university: "",
    biography: "",
    website: "",
    githubUrl: "",
    linkedinUrl: "",
    skills: [] as string[],
    intents: ["BUILD_PROFILE"] as string[],
  });

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
      return;
    }
    if (user?.onboarded) {
      const params = new URLSearchParams(window.location.search);
      const next = params.get("next") || sessionStorage.getItem("proof_invite_redirect");
      if (next) sessionStorage.removeItem("proof_invite_redirect");
      router.replace(next || "/dashboard");
      return;
    }
    if (user && !form.name) setForm((current) => ({ ...current, name: user.name }));
  }, [loading, user, router, form.name]);

  const progress = useMemo(() => Math.round((step / 5) * 100), [step]);

  function addSkill(value = skillDraft) {
    const skill = value.trim();
    if (!skill || form.skills.some((item) => item.toLowerCase() === skill.toLowerCase()) || form.skills.length >= 20) return;
    setForm((current) => ({ ...current, skills: [...current.skills, skill] }));
    setSkillDraft("");
  }

  function skillKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addSkill();
    }
  }

  function toggleIntent(value: string) {
    setForm((current) => ({
      ...current,
      intents: current.intents.includes(value)
        ? current.intents.filter((item) => item !== value)
        : [...current.intents, value],
    }));
  }

  function canContinue() {
    if (step === 1) return form.name.trim().length >= 2 && form.headline.trim().length >= 3 && form.location.trim().length >= 2 && form.industry;
    if (step === 2) return form.isStudent ? Boolean(form.university.trim()) : Boolean(form.currentTitle.trim());
    if (step === 3) return form.skills.length > 0;
    if (step === 4) return true;
    return form.intents.length > 0;
  }

  async function finish(event: FormEvent) {
    event.preventDefault();
    if (!canContinue()) return;
    setBusy(true);
    setError("");
    try {
      const result = await api.post<any>("/api/users/me/onboarding", {
        name: form.name,
        headline: form.headline,
        avatarUrl: form.avatarUrl || null,
        location: form.location,
        country: form.country || null,
        industry: form.industry,
        currentTitle: form.isStudent ? null : form.currentTitle || null,
        currentCompany: form.isStudent ? null : form.currentCompany || null,
        isStudent: form.isStudent,
        university: form.isStudent ? form.university || null : null,
        biography: form.biography || null,
        website: form.website || null,
        githubUrl: form.githubUrl || null,
        linkedinUrl: form.linkedinUrl || null,
        skills: form.skills.map((name) => ({ name, level: 3 })),
        intents: form.intents,
      });
      await refresh();
      const params = new URLSearchParams(window.location.search);
      const next = params.get("next") || sessionStorage.getItem("proof_invite_redirect");
      if (next) {
        sessionStorage.removeItem("proof_invite_redirect");
        router.replace(next);
      } else {
        router.replace(result.shouldSetUpCompany ? "/companies?setup=1" : "/dashboard");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Profile setup could not be completed");
    } finally {
      setBusy(false);
    }
  }

  if (loading || !user) {
    return <main className="app-loading">Preparing your profile…</main>;
  }

  return (
    <main className="min-h-screen bg-[var(--surface)]">
      <header className="auth-header">
        <Logo />
        <div className="flex items-center gap-3">
          <span className="hidden text-xs subtle-text sm:inline">Step {step} of 5</span>
          <ThemeToggle compact />
        </div>
      </header>

      <div className="mx-auto w-[min(760px,calc(100%-32px))] pb-16 pt-8">
        <div className="mb-8">
          <div className="h-1 overflow-hidden rounded-full bg-[var(--surface-3)]">
            <div className="h-full bg-[var(--brand)] transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <form onSubmit={finish}>
          {step === 1 && (
            <section>
              <div className="auth-heading">
                <h1>Build your professional identity</h1>
                <p>This is the public profile people, collaborators, and companies will know you by.</p>
              </div>

              <div className="mt-7 grid gap-6 sm:grid-cols-[120px_1fr]">
                <div>
                  <Avatar name={form.name || user.name} src={form.avatarUrl || null} size="xl" />
                  <p className="mt-2 text-[10px] leading-4 subtle-text">Profile photo URL is optional for now.</p>
                </div>
                <div className="grid gap-4">
                  <div>
                    <label className="label">Full name</label>
                    <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Professional headline</label>
                    <input
                      className="input"
                      value={form.headline}
                      onChange={(e) => setForm({ ...form, headline: e.target.value })}
                      placeholder="Product Designer · B2B SaaS"
                    />
                  </div>
                  <div>
                    <label className="label">Profile photo URL <span className="label-optional">optional</span></label>
                    <input className="input" type="url" value={form.avatarUrl} onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })} placeholder="https://…" />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label">Location</label>
                      <input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Lahore, Pakistan" />
                    </div>
                    <div>
                      <label className="label">Country <span className="label-optional">optional</span></label>
                      <input className="input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Pakistan" />
                    </div>
                  </div>
                  <div>
                    <label className="label">Industry</label>
                    <select className="input" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })}>
                      <option value="">Choose your industry</option>
                      {industries.map((industry) => <option key={industry}>{industry}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            </section>
          )}

          {step === 2 && (
            <section>
              <div className="auth-heading">
                <h1>What are you doing now?</h1>
                <p>Your current work or education gives your profile immediate professional context.</p>
              </div>

              <div className="mt-7 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="rounded-md border p-4 text-left"
                  style={{ borderColor: !form.isStudent ? "var(--brand)" : "var(--line)", background: !form.isStudent ? "var(--brand-soft)" : "var(--surface)" }}
                  onClick={() => setForm({ ...form, isStudent: false })}
                >
                  <BriefcaseBusiness size={19} />
                  <div className="mt-3 text-sm font-semibold">I’m working</div>
                  <div className="mt-1 text-xs subtle-text">Employed, freelance, founder, or independent.</div>
                </button>
                <button
                  type="button"
                  className="rounded-md border p-4 text-left"
                  style={{ borderColor: form.isStudent ? "var(--brand)" : "var(--line)", background: form.isStudent ? "var(--brand-soft)" : "var(--surface)" }}
                  onClick={() => setForm({ ...form, isStudent: true })}
                >
                  <GraduationCap size={19} />
                  <div className="mt-3 text-sm font-semibold">I’m a student</div>
                  <div className="mt-1 text-xs subtle-text">University, college, bootcamp, or another program.</div>
                </button>
              </div>

              <div className="mt-5 grid gap-4">
                {form.isStudent ? (
                  <div>
                    <label className="label">University or school</label>
                    <input className="input" value={form.university} onChange={(e) => setForm({ ...form, university: e.target.value })} placeholder="University of Central Punjab" />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="label">Current title</label>
                      <input className="input" value={form.currentTitle} onChange={(e) => setForm({ ...form, currentTitle: e.target.value })} placeholder="Backend Engineer" />
                    </div>
                    <div>
                      <label className="label">Company or organization <span className="label-optional">optional</span></label>
                      <input className="input" value={form.currentCompany} onChange={(e) => setForm({ ...form, currentCompany: e.target.value })} placeholder="Atlas Labs" />
                    </div>
                  </>
                )}
              </div>
            </section>
          )}

          {step === 3 && (
            <section>
              <div className="auth-heading">
                <h1>What are you good at?</h1>
                <p>Add a few skills that best represent the work you want to be known for. You can edit these later.</p>
              </div>

              <div className="mt-7">
                <label className="label">Skills</label>
                <input
                  className="input"
                  value={skillDraft}
                  onChange={(e) => setSkillDraft(e.target.value)}
                  onKeyDown={skillKeyDown}
                  onBlur={() => addSkill()}
                  placeholder="Type a skill and press Enter"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {form.skills.map((skill) => (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => setForm({ ...form, skills: form.skills.filter((item) => item !== skill) })}
                      className="badge !px-3 !py-1.5"
                    >
                      {skill} <span className="opacity-60">×</span>
                    </button>
                  ))}
                </div>
                {!form.skills.length && <p className="mt-2 text-xs subtle-text">Examples: Financial Modeling, Talent Acquisition, Python, Product Strategy, Graphic Design.</p>}
              </div>
            </section>
          )}

          {step === 4 && (
            <section>
              <div className="auth-heading">
                <h1>Tell people more about your work</h1>
                <p>This section is yours: your story, portfolio, and professional links.</p>
              </div>

              <div className="mt-7 grid gap-4">
                <div>
                  <label className="label">About <span className="label-optional">optional</span></label>
                  <textarea className="input min-h-36 resize-y" value={form.biography} onChange={(e) => setForm({ ...form, biography: e.target.value })} placeholder="What do you work on? What kinds of problems do you care about?" />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="label">Website</label>
                    <input className="input" type="url" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://…" />
                  </div>
                  <div>
                    <label className="label">LinkedIn</label>
                    <input className="input" type="url" value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} placeholder="https://…" />
                  </div>
                  <div>
                    <label className="label">GitHub</label>
                    <input className="input" type="url" value={form.githubUrl} onChange={(e) => setForm({ ...form, githubUrl: e.target.value })} placeholder="https://…" />
                  </div>
                </div>
              </div>
            </section>
          )}

          {step === 5 && (
            <section>
              <div className="auth-heading">
                <h1>What do you want from Proof?</h1>
                <p>Choose everything that applies. These are preferences, not account types—you can change direction anytime.</p>
              </div>

              <div className="mt-7 grid gap-2 sm:grid-cols-2">
                {intents.map((item) => {
                  const selected = form.intents.includes(item.value);
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => toggleIntent(item.value)}
                      className="flex items-start gap-3 rounded-md border p-4 text-left"
                      style={{ borderColor: selected ? "var(--brand)" : "var(--line)", background: selected ? "var(--brand-soft)" : "var(--surface)" }}
                    >
                      <item.icon size={18} />
                      <span className="min-w-0 flex-1 text-sm font-semibold">{item.label}</span>
                      {selected && <Check size={15} style={{ color: "var(--brand)" }} />}
                    </button>
                  );
                })}
              </div>

              {(form.intents.includes("HIRE") || form.intents.includes("REPRESENT_COMPANY")) && (
                <div className="mt-5 rounded-md border p-4" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
                  <div className="flex items-start gap-3">
                    <Building2 size={18} className="mt-0.5" />
                    <div>
                      <div className="text-sm font-semibold">Company access comes next</div>
                      <p className="mt-1 text-xs leading-5 subtle-text">
                        Your personal profile remains your identity. After onboarding, you can create or open a company profile and receive hiring permissions through that workspace.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {error && <div className="form-error mt-6">{error}</div>}

          <div className="mt-8 flex items-center justify-between border-t pt-5" style={{ borderColor: "var(--line)" }}>
            <button
              type="button"
              disabled={step === 1 || busy}
              onClick={() => setStep((value) => Math.max(1, value - 1))}
              className="btn-secondary"
            >
              <ArrowLeft size={15} /> Back
            </button>

            {step < 5 ? (
              <button
                type="button"
                disabled={!canContinue()}
                onClick={() => setStep((value) => Math.min(5, value + 1))}
                className="btn-primary"
              >
                Continue <ArrowRight size={15} />
              </button>
            ) : (
              <button disabled={!canContinue() || busy} className="btn-primary">
                {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                Finish profile
              </button>
            )}
          </div>
        </form>
      </div>
    </main>
  );
}
