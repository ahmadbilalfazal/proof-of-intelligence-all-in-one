"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronRight,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Empty, Metric, PageHeader, SectionHeader, Status } from "@/components/ui";
import { useAuth } from "@/components/auth-provider";

type Tab = "search" | "compare" | "assessments";

export default function Company() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("search");
  const [q, setQ] = useState("");
  const [skill, setSkill] = useState("");
  const [country, setCountry] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [assessmentForm, setAssessmentForm] = useState({
    companyId: "",
    title: "",
    description: "",
    challengeId: "",
    startsAt: "",
    endsAt: "",
  });
  const [notice, setNotice] = useState("");

  const { data: candidates = [] } = useQuery({
    queryKey: ["candidates", q, skill, country],
    queryFn: () =>
      api.get<any[]>(
        `/api/company/candidates?q=${encodeURIComponent(q)}&skill=${encodeURIComponent(skill)}&country=${encodeURIComponent(country)}`,
      ),
  });

  const { data: workspace = [] } = useQuery({
    queryKey: ["company-workspace"],
    queryFn: () => api.get<any[]>("/api/company/workspace"),
  });

  const { data: challenges = [] } = useQuery({
    queryKey: ["challenges"],
    queryFn: () => api.get<any[]>("/api/challenges"),
  });

  const compareIds = selected.join(",");
  const { data: comparison = [] } = useQuery({
    queryKey: ["candidate-compare", compareIds],
    queryFn: () => api.get<any[]>(`/api/company/compare?ids=${encodeURIComponent(compareIds)}`),
    enabled: selected.length >= 2,
  });

  const createAssessment = useMutation({
    mutationFn: () =>
      api.post("/api/company/assessments", {
        companyId: assessmentForm.companyId,
        title: assessmentForm.title,
        description: assessmentForm.description,
        challengeId: assessmentForm.challengeId || undefined,
        startsAt: assessmentForm.startsAt ? new Date(assessmentForm.startsAt).toISOString() : undefined,
        endsAt: assessmentForm.endsAt ? new Date(assessmentForm.endsAt).toISOString() : undefined,
      }),
    onSuccess: async () => {
      setCreateOpen(false);
      setAssessmentForm({ companyId: "", title: "", description: "", challengeId: "", startsAt: "", endsAt: "" });
      setNotice("Assessment created.");
      await qc.invalidateQueries({ queryKey: ["company-workspace"] });
    },
  });

  const invite = useMutation({
    mutationFn: ({ assessmentId, userId }: { assessmentId: string; userId: string }) =>
      api.post(`/api/company/assessments/${assessmentId}/invite`, { userId }),
    onSuccess: () => setNotice("Candidate invited to the assessment."),
  });

  const canCreateAssessment = user && ["COMPANY_ADMIN", "ADMIN"].includes(user.role);
  const assessments = useMemo(
    () => workspace.flatMap((company: any) => company.assessments.map((assessment: any) => ({ ...assessment, company }))),
    [workspace],
  );

  function toggleSelected(id: string) {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : current.length >= 4
          ? current
          : [...current, id],
    );
  }

  function submitAssessment(event: FormEvent) {
    event.preventDefault();
    createAssessment.mutate();
  }

  return (
    <>
      <PageHeader
        title="Talent"
        description="Search profiles, compare evidence, and manage live assessment workflows."
        action={
          canCreateAssessment ? (
            <button type="button" className="btn-primary" onClick={() => { setCreateOpen(true); setTab("assessments"); }}>
              <Plus size={15} /> New assessment
            </button>
          ) : undefined
        }
      />

      <div className="mb-4 flex gap-1 border-b" style={{ borderColor: "var(--line)" }}>
        {[
          ["search", "Search"],
          ["compare", `Compare${selected.length ? ` (${selected.length})` : ""}`],
          ["assessments", "Assessments"],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value as Tab)}
            className="border-b-2 px-4 py-2.5 text-xs font-semibold"
            style={{
              borderColor: tab === value ? "var(--ink)" : "transparent",
              color: tab === value ? "var(--ink)" : "var(--muted)",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="mb-4 flex items-center justify-between rounded-md border px-3 py-2 text-xs" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
          <span className="flex items-center gap-2"><Check size={14} style={{ color: "var(--success)" }} /> {notice}</span>
          <button type="button" onClick={() => setNotice("")}><X size={14} /></button>
        </div>
      )}

      {tab === "search" && (
        <>
          <section className="section-card mb-4 p-3">
            <div className="grid gap-2 md:grid-cols-[1fr_220px_180px]">
              <label className="flex min-h-10 items-center gap-2 rounded-md border px-3" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
                <Search size={15} className="subtle-text" />
                <input
                  className="min-w-0 flex-1 border-0 bg-transparent text-sm outline-none"
                  placeholder="Name, role, or expertise"
                  value={q}
                  onChange={(event) => setQ(event.target.value)}
                />
              </label>
              <input className="input" placeholder="Skill" value={skill} onChange={(event) => setSkill(event.target.value)} />
              <input className="input" placeholder="Country" value={country} onChange={(event) => setCountry(event.target.value)} />
            </div>
          </section>

          <section className="section-card">
            <div className="hidden grid-cols-[36px_1fr_230px_100px] gap-4 border-b px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.06em] subtle-text md:grid" style={{ borderColor: "var(--line)" }}>
              <span /><span>Candidate</span><span>Skills</span><span className="text-right">Score</span>
            </div>
            {candidates.map((person: any) => {
              const checked = selected.includes(person.id);
              return (
                <div
                  key={person.id}
                  className="grid gap-3 border-b p-4 last:border-b-0 md:grid-cols-[36px_1fr_230px_100px] md:items-center"
                  style={{ borderColor: "var(--line)", background: checked ? "var(--brand-soft)" : undefined }}
                >
                  <button
                    type="button"
                    onClick={() => toggleSelected(person.id)}
                    className="grid h-5 w-5 place-items-center rounded border"
                    style={{
                      borderColor: checked ? "var(--brand)" : "var(--line-strong)",
                      background: checked ? "var(--brand)" : "var(--surface)",
                      color: "white",
                    }}
                    aria-label={checked ? "Remove from comparison" : "Add to comparison"}
                  >
                    {checked && <Check size={12} />}
                  </button>

                  <Link href={`/profile/${person.id}`} className="flex min-w-0 items-center gap-3">
                    <Avatar name={person.name} src={person.avatarUrl} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-semibold">
                        <span className="truncate">{person.name}</span>
                        {person.identityVerifiedAt && <ShieldCheck size={13} style={{ color: "var(--success)" }} />}
                      </div>
                      <div className="mt-1 truncate text-xs subtle-text">{person.headline || "Proof member"}</div>
                      <div className="mt-1 text-[10px] subtle-text">
                        {[person.university, person.country].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                  </Link>

                  <div className="flex flex-wrap gap-1">
                    {person.skills.slice(0, 4).map((item: any) => <Badge key={item.skillId}>{item.skill.name}</Badge>)}
                  </div>

                  <div className="md:text-right">
                    <div className="text-lg font-semibold">{Number(person.globalScore).toFixed(1)}</div>
                    <div className="text-[9px] subtle-text">Proof score</div>
                  </div>
                </div>
              );
            })}
            {!candidates.length && <div className="p-8 text-center text-xs subtle-text">No candidates match these filters.</div>}
          </section>

          {selected.length >= 2 && (
            <div className="sticky bottom-3 mt-3 flex items-center justify-between rounded-md border bg-[var(--surface)] px-4 py-3 shadow-lg" style={{ borderColor: "var(--line)" }}>
              <span className="text-xs"><strong>{selected.length}</strong> candidates selected</span>
              <button type="button" onClick={() => setTab("compare")} className="btn-primary !min-h-9">
                Compare candidates <ChevronRight size={14} />
              </button>
            </div>
          )}
        </>
      )}

      {tab === "compare" && (
        <>
          {selected.length < 2 ? (
            <Empty
              title="Select at least two candidates"
              description="Go back to Search and choose two to four people to compare."
              action={<button onClick={() => setTab("search")} className="btn-secondary">Open search</button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <section className="section-card min-w-[760px]">
                <div className="grid border-b" style={{ gridTemplateColumns: `180px repeat(${comparison.length}, minmax(180px, 1fr))`, borderColor: "var(--line)" }}>
                  <div className="p-4 text-xs font-semibold subtle-text">Candidate</div>
                  {comparison.map((person: any) => (
                    <div key={person.id} className="border-l p-4" style={{ borderColor: "var(--line)" }}>
                      <div className="text-sm font-semibold">{person.name}</div>
                      <div className="mt-1 text-xs subtle-text">{person.headline || "Proof member"}</div>
                    </div>
                  ))}
                </div>
                {[
                  ["Proof score", (person: any) => Number(person.globalScore).toFixed(1)],
                  ["Country", (person: any) => person.country || "—"],
                  ["University", (person: any) => person.university || "—"],
                  ["Analyzed sessions", (person: any) => person.metricSnapshots?.length ?? 0],
                  ["Recent reports", (person: any) => person.reports?.length ?? 0],
                ].map(([label, getValue]) => (
                  <div
                    key={String(label)}
                    className="grid border-b last:border-b-0"
                    style={{ gridTemplateColumns: `180px repeat(${comparison.length}, minmax(180px, 1fr))`, borderColor: "var(--line)" }}
                  >
                    <div className="p-4 text-xs font-semibold subtle-text">{String(label)}</div>
                    {comparison.map((person: any) => (
                      <div key={person.id} className="border-l p-4 text-sm" style={{ borderColor: "var(--line)" }}>
                        {(getValue as (person: any) => any)(person)}
                      </div>
                    ))}
                  </div>
                ))}
              </section>

              <div className="mt-4 grid gap-4" style={{ gridTemplateColumns: `repeat(${comparison.length}, minmax(260px, 1fr))` }}>
                {comparison.map((person: any) => {
                  const latest = person.metricSnapshots?.[0];
                  return (
                    <section key={person.id} className="section-card">
                      <SectionHeader title={person.name} />
                      <div className="space-y-4 p-4">
                        {latest ? (
                          <>
                            <Metric label="Problem solving" value={Number(latest.problemSolving)} />
                            <Metric label="Communication" value={Number(latest.communication)} />
                            <Metric label="Adaptability" value={Number(latest.adaptability)} />
                            <Metric label="Accuracy" value={Number(latest.accuracy)} />
                          </>
                        ) : (
                          <div className="text-xs subtle-text">No performance snapshot.</div>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {tab === "assessments" && (
        <div className="two-column-main">
          <main className="space-y-4">
            {createOpen && canCreateAssessment && (
              <section className="section-card">
                <SectionHeader
                  title="New assessment"
                  description="Create an assessment under one of your company workspaces."
                  action={<button type="button" className="btn-quiet !min-h-8 !px-2" onClick={() => setCreateOpen(false)}><X size={15} /></button>}
                />
                <form onSubmit={submitAssessment} className="p-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="label">Company</label>
                      <select
                        required
                        className="input"
                        value={assessmentForm.companyId}
                        onChange={(event) => setAssessmentForm({ ...assessmentForm, companyId: event.target.value })}
                      >
                        <option value="">Select company</option>
                        {workspace.map((company: any) => <option value={company.id} key={company.id}>{company.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Challenge</label>
                      <select
                        className="input"
                        value={assessmentForm.challengeId}
                        onChange={(event) => setAssessmentForm({ ...assessmentForm, challengeId: event.target.value })}
                      >
                        <option value="">No linked challenge</option>
                        {challenges.map((challenge: any) => <option value={challenge.id} key={challenge.id}>{challenge.title}</option>)}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="label">Title</label>
                      <input
                        required
                        minLength={3}
                        className="input"
                        value={assessmentForm.title}
                        onChange={(event) => setAssessmentForm({ ...assessmentForm, title: event.target.value })}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="label">Description</label>
                      <textarea
                        className="input min-h-24 resize-y"
                        value={assessmentForm.description}
                        onChange={(event) => setAssessmentForm({ ...assessmentForm, description: event.target.value })}
                      />
                    </div>
                    <div>
                      <label className="label">Starts</label>
                      <input type="datetime-local" className="input" value={assessmentForm.startsAt} onChange={(event) => setAssessmentForm({ ...assessmentForm, startsAt: event.target.value })} />
                    </div>
                    <div>
                      <label className="label">Ends</label>
                      <input type="datetime-local" className="input" value={assessmentForm.endsAt} onChange={(event) => setAssessmentForm({ ...assessmentForm, endsAt: event.target.value })} />
                    </div>
                  </div>
                  {createAssessment.error && <div className="form-error mt-4">{createAssessment.error.message}</div>}
                  <div className="mt-5 flex justify-end">
                    <button disabled={createAssessment.isPending} className="btn-primary">
                      {createAssessment.isPending ? "Creating…" : "Create assessment"}
                    </button>
                  </div>
                </form>
              </section>
            )}

            <section className="section-card">
              <SectionHeader title="Assessments" description="Active and historical assessment workflows." />
              {assessments.length ? (
                assessments.map((assessment: any) => (
                  <div key={assessment.id} className="border-b p-4 last:border-b-0" style={{ borderColor: "var(--line)" }}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold">{assessment.title}</h3>
                          <Status tone={assessment.status === "ACTIVE" ? "live" : "neutral"}>{assessment.status}</Status>
                        </div>
                        <div className="mt-1 text-xs subtle-text">{assessment.company.name}</div>
                        {assessment.description && <p className="mt-2 text-xs leading-5 subtle-text">{assessment.description}</p>}
                      </div>
                      <div className="text-right text-[10px] subtle-text">
                        <div>{assessment._count?.invites ?? 0} invites</div>
                        {assessment.startsAt && <div className="mt-1">{new Date(assessment.startsAt).toLocaleString()}</div>}
                      </div>
                    </div>

                    {selected.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t pt-3" style={{ borderColor: "var(--line)" }}>
                        {selected.map((id) => {
                          const candidate = candidates.find((person: any) => person.id === id);
                          if (!candidate) return null;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => invite.mutate({ assessmentId: assessment.id, userId: id })}
                              className="btn-secondary !min-h-8 !px-2.5 !text-[11px]"
                            >
                              Invite {candidate.name.split(" ")[0]}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-xs subtle-text">No assessments in this workspace yet.</div>
              )}
            </section>
          </main>

          <aside className="space-y-4">
            <section className="section-card">
              <SectionHeader title="Company workspace" />
              {workspace.length ? workspace.map((company: any) => (
                <div key={company.id} className="border-b p-4 last:border-b-0" style={{ borderColor: "var(--line)" }}>
                  <div className="text-sm font-semibold">{company.name}</div>
                  <div className="mt-1 text-[10px] subtle-text">{company.members.length} members · {company.assessments.length} assessments</div>
                </div>
              )) : <div className="p-4 text-xs subtle-text">No company workspace is linked to this account.</div>}
            </section>

            <section className="section-card p-4">
              <div className="flex items-center gap-2 text-xs font-semibold"><Users size={15} /> Selected candidates</div>
              <div className="mt-3 space-y-2">
                {selected.map((id) => {
                  const candidate = candidates.find((person: any) => person.id === id);
                  return candidate ? (
                    <div key={id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate">{candidate.name}</span>
                      <button type="button" onClick={() => toggleSelected(id)}><X size={13} className="subtle-text" /></button>
                    </div>
                  ) : null;
                })}
                {!selected.length && <div className="text-xs subtle-text">Select candidates in Search.</div>}
              </div>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
