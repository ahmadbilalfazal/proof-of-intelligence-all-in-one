"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Check,
  ChevronRight,
  ExternalLink,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  UserPlus,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Empty, Metric, PageHeader, SectionHeader, Status } from "@/components/ui";
import { CompanyJobs } from "@/components/company-jobs";

type Tab = "jobs" | "search" | "compare" | "assessments" | "workspace";

export default function CompanyWorkspace() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("jobs");
  const [q, setQ] = useState("");
  const [skill, setSkill] = useState("");
  const [country, setCountry] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [memberForm, setMemberForm] = useState({ companyId: "", email: "", role: "MEMBER" });
  const [assessmentForm, setAssessmentForm] = useState({
    companyId: "",
    title: "",
    description: "",
    challengeId: "",
    startsAt: "",
    endsAt: "",
  });

  const { data: workspace = [] } = useQuery({
    queryKey: ["company-workspace"],
    queryFn: () => api.get<any[]>("/api/company/workspace"),
  });

  const hasHiringAccess = workspace.some((company: any) => company.canHire);

  const { data: candidates = [] } = useQuery({
    queryKey: ["candidates", q, skill, country],
    queryFn: () =>
      api.get<any[]>(
        `/api/company/candidates?q=${encodeURIComponent(q)}&skill=${encodeURIComponent(skill)}&country=${encodeURIComponent(country)}`,
      ),
    enabled: hasHiringAccess,
  });

  const { data: challenges = [] } = useQuery({
    queryKey: ["challenges"],
    queryFn: () => api.get<any[]>("/api/challenges"),
  });

  const compareIds = selected.join(",");
  const { data: comparison = [] } = useQuery({
    queryKey: ["candidate-compare", compareIds],
    queryFn: () => api.get<any[]>(`/api/company/compare?ids=${encodeURIComponent(compareIds)}`),
    enabled: selected.length >= 2 && hasHiringAccess,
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

  const addMember = useMutation({
    mutationFn: (value: { companyId: string; email: string; role: string }) =>
      api.post(`/api/company/companies/${value.companyId}/members`, {
        email: value.email,
        role: value.role,
      }),
    onSuccess: async (result: any) => {
      setNotice(result?.updated ? "Company member role updated." : "Company invitation sent.");
      setMemberForm({ companyId: "", email: "", role: "MEMBER" });
      await qc.invalidateQueries({ queryKey: ["company-workspace"] });
    },
  });

  const reviewJoinRequest = useMutation({
    mutationFn: (value: { companyId: string; requestId: string; approved: boolean }) =>
      api.post(
        `/api/company/companies/${value.companyId}/join-requests/${value.requestId}/review`,
        { approved: value.approved },
      ),
    onSuccess: async () => {
      setNotice("Company join request reviewed.");
      await qc.invalidateQueries({ queryKey: ["company-workspace"] });
    },
  });

  const assessments = useMemo(
    () =>
      workspace.flatMap((company: any) =>
        company.assessments.map((assessment: any) => ({ ...assessment, company })),
      ),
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

  function submitMember(event: FormEvent, companyId: string) {
    event.preventDefault();
    if (!memberForm.email.trim()) return;
    addMember.mutate({
      companyId,
      email: memberForm.email.trim(),
      role: memberForm.role,
    });
  }

  if (!workspace.length) {
    return (
      <>
        <PageHeader
          title="Company workspace"
          description="Company permissions live separately from your personal professional identity."
        />
        <Empty
          title="You are not part of a company workspace yet"
          description="Create a company profile, or ask an existing company owner to add your Proof email."
          action={<Link href="/companies?setup=1" className="btn-primary"><Building2 size={15} /> Find or create company</Link>}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Company workspace"
        description="Hire, assess, and manage company access without changing your personal Proof identity."
        action={
          hasHiringAccess && tab === "assessments" ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setCreateOpen(true);
                setTab("assessments");
              }}
            >
              <Plus size={15} /> New assessment
            </button>
          ) : undefined
        }
      />

      <div className="mb-4 flex gap-1 overflow-x-auto border-b" style={{ borderColor: "var(--line)" }}>
        {[
          ["jobs", "Jobs"],
          ["search", "Talent"],
          ["compare", `Compare${selected.length ? ` (${selected.length})` : ""}`],
          ["assessments", "Assessments"],
          ["workspace", "Workspace"],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value as Tab)}
            className="whitespace-nowrap border-b-2 px-4 py-2.5 text-xs font-semibold"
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

      {tab === "jobs" && <CompanyJobs />}

      {tab === "search" && (
        <>
          {!hasHiringAccess ? (
            <Empty title="Hiring access is not enabled" description="A company owner or admin can give you Recruiter or Hiring Manager access from the Workspace tab." />
          ) : (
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
                          <div className="mt-1 truncate text-xs subtle-text">{person.headline || person.currentTitle || "Proof member"}</div>
                          <div className="mt-1 text-[10px] subtle-text">
                            {[person.currentCompany, person.location || person.country].filter(Boolean).join(" · ")}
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
        </>
      )}

      {tab === "compare" && (
        selected.length < 2 ? (
          <Empty title="Select at least two candidates" description="Choose two to four people from Talent to compare their evidence." action={<button onClick={() => setTab("search")} className="btn-secondary">Open talent search</button>} />
        ) : (
          <div className="overflow-x-auto">
            <section className="section-card min-w-[760px]">
              <div className="grid border-b" style={{ gridTemplateColumns: `180px repeat(${comparison.length}, minmax(180px, 1fr))`, borderColor: "var(--line)" }}>
                <div className="p-4 text-xs font-semibold subtle-text">Candidate</div>
                {comparison.map((person: any) => (
                  <div key={person.id} className="border-l p-4" style={{ borderColor: "var(--line)" }}>
                    <div className="text-sm font-semibold">{person.name}</div>
                    <div className="mt-1 text-xs subtle-text">{person.currentTitle || person.headline || "Proof member"}</div>
                  </div>
                ))}
              </div>
              {[
                ["Proof score", (person: any) => Number(person.globalScore).toFixed(1)],
                ["Current role", (person: any) => person.currentTitle || "—"],
                ["Company", (person: any) => person.currentCompany || "—"],
                ["Location", (person: any) => person.location || person.country || "—"],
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
                      ) : <div className="text-xs subtle-text">No performance snapshot.</div>}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        )
      )}

      {tab === "assessments" && (
        <div className="two-column-main">
          <main className="space-y-4">
            {createOpen && hasHiringAccess && (
              <section className="section-card">
                <SectionHeader title="New assessment" description="Create an assessment under one of your company workspaces." action={<button type="button" className="btn-quiet !min-h-8 !px-2" onClick={() => setCreateOpen(false)}><X size={15} /></button>} />
                <form onSubmit={submitAssessment} className="p-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="label">Company</label>
                      <select required className="input" value={assessmentForm.companyId} onChange={(event) => setAssessmentForm({ ...assessmentForm, companyId: event.target.value })}>
                        <option value="">Select company</option>
                        {workspace.filter((company: any) => company.canHire).map((company: any) => <option value={company.id} key={company.id}>{company.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Challenge</label>
                      <select className="input" value={assessmentForm.challengeId} onChange={(event) => setAssessmentForm({ ...assessmentForm, challengeId: event.target.value })}>
                        <option value="">No linked challenge</option>
                        {challenges.map((challenge: any) => <option value={challenge.id} key={challenge.id}>{challenge.title}</option>)}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="label">Title</label>
                      <input required minLength={3} className="input" value={assessmentForm.title} onChange={(event) => setAssessmentForm({ ...assessmentForm, title: event.target.value })} />
                    </div>
                    <div className="md:col-span-2">
                      <label className="label">Description</label>
                      <textarea className="input min-h-24 resize-y" value={assessmentForm.description} onChange={(event) => setAssessmentForm({ ...assessmentForm, description: event.target.value })} />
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
                  <div className="mt-5 flex justify-end"><button disabled={createAssessment.isPending} className="btn-primary">{createAssessment.isPending ? "Creating…" : "Create assessment"}</button></div>
                </form>
              </section>
            )}

            <section className="section-card">
              <SectionHeader title="Assessments" description="Active and historical company assessment workflows." />
              {assessments.length ? assessments.map((assessment: any) => (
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
                  {selected.length > 0 && assessment.company.canHire && (
                    <div className="mt-3 flex flex-wrap gap-2 border-t pt-3" style={{ borderColor: "var(--line)" }}>
                      {selected.map((id) => {
                        const candidate = candidates.find((person: any) => person.id === id);
                        return candidate ? (
                          <button key={id} type="button" onClick={() => invite.mutate({ assessmentId: assessment.id, userId: id })} className="btn-secondary !min-h-8 !px-2.5 !text-[11px]">
                            Invite {candidate.name.split(" ")[0]}
                          </button>
                        ) : null;
                      })}
                    </div>
                  )}
                </div>
              )) : <div className="p-6 text-center text-xs subtle-text">No assessments in these workspaces yet.</div>}
            </section>
          </main>

          <aside className="space-y-4">
            <section className="section-card">
              <SectionHeader title="Companies" />
              {workspace.map((company: any) => (
                <Link href={`/companies/${company.slug}`} key={company.id} className="list-row">
                  <div>
                    <div className="text-xs font-semibold">{company.name}</div>
                    <div className="mt-1 text-[10px] subtle-text">{company.viewerRole?.replaceAll("_", " ")} · {company.assessments.length} assessments</div>
                  </div>
                  <ExternalLink size={13} className="subtle-text" />
                </Link>
              ))}
            </section>
          </aside>
        </div>
      )}

      {tab === "workspace" && (
        <div className="space-y-4">
          {workspace.map((company: any) => (
            <section className="section-card" key={company.id}>
              <div className="section-card-header">
                <div className="flex items-center gap-3">
                  <Avatar name={company.name} src={company.logoUrl} size="md" className="!rounded-md" />
                  <div>
                    <h2>{company.name}</h2>
                    <p>{company.viewerRole?.replaceAll("_", " ")} · {company.members.length} members</p>
                  </div>
                </div>
                <Link href={`/companies/${company.slug}`} className="btn-secondary !min-h-8 !text-xs">Public profile <ExternalLink size={12} /></Link>
              </div>

              {company.canManage && company.invitations?.length > 0 && (
                <div className="border-b p-4" style={{ borderColor: "var(--line)" }}>
                  <div className="flex items-center gap-2 text-xs font-semibold"><Mail size={13} /> Pending invitations</div>
                  <div className="mt-3 space-y-2">
                    {company.invitations.map((invitation: any) => (
                      <div
                        key={invitation.id}
                        className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
                        style={{ borderColor: "var(--line)" }}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold">{invitation.email}</div>
                          <div className="mt-1 text-[10px] subtle-text">
                            {(invitation.role || "MEMBER").replaceAll("_", " ")} · invited by {invitation.inviter?.name || "company admin"}
                          </div>
                        </div>
                        <div className="text-[10px] subtle-text">
                          Expires {new Date(invitation.expiresAt).toLocaleDateString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {company.canManage && company.joinRequests?.length > 0 && (
                <div className="border-b p-4" style={{ borderColor: "var(--line)" }}>
                  <div className="text-xs font-semibold">Pending join requests</div>
                  <div className="mt-3 space-y-2">
                    {company.joinRequests.map((request: any) => (
                      <div
                        key={request.id}
                        className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
                        style={{ borderColor: "var(--line)" }}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={request.user.name} src={request.user.avatarUrl} size="sm" />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold">{request.user.name}</div>
                            <div className="mt-0.5 truncate text-[10px] subtle-text">
                              {request.user.headline || request.user.email}
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => reviewJoinRequest.mutate({ companyId: company.id, requestId: request.id, approved: false })}
                            className="btn-secondary !min-h-8 !px-2.5 !text-[11px]"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => reviewJoinRequest.mutate({ companyId: company.id, requestId: request.id, approved: true })}
                            className="btn-primary !min-h-8 !px-2.5 !text-[11px]"
                          >
                            Approve
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid lg:grid-cols-[1fr_330px]">
                <div>
                  {company.members.map((membership: any) => (
                    <div key={membership.userId} className="list-row">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={membership.user.name} src={membership.user.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold">{membership.user.name}</div>
                          <div className="mt-0.5 truncate text-[10px] subtle-text">{membership.user.headline || membership.user.email}</div>
                        </div>
                      </div>
                      <Badge>{membership.role.replaceAll("_", " ")}</Badge>
                    </div>
                  ))}
                </div>

                <aside className="border-l p-4" style={{ borderColor: "var(--line)" }}>
                  {company.canManage ? (
                    <>
                      <div className="flex items-center gap-2 text-xs font-semibold"><UserPlus size={14} /> Invite member</div>
                      <p className="mt-1 text-[10px] leading-4 subtle-text">They can accept by email even if they do not have a Proof account yet.</p>
                      <form
                        onSubmit={(event) => submitMember(event, company.id)}
                        className="mt-3 space-y-3"
                      >
                        <input className="input !min-h-9 text-xs" type="email" required placeholder="person@example.com" value={memberForm.companyId === company.id ? memberForm.email : ""} onChange={(e) => setMemberForm({ companyId: company.id, email: e.target.value, role: memberForm.companyId === company.id ? memberForm.role : "MEMBER" })} />
                        <select className="input !min-h-9 text-xs" value={memberForm.companyId === company.id ? memberForm.role : "MEMBER"} onChange={(e) => setMemberForm({ companyId: company.id, email: memberForm.companyId === company.id ? memberForm.email : "", role: e.target.value })}>
                          {["MEMBER", "HIRING_MANAGER", "RECRUITER", "ADMIN"].map((role) => <option key={role}>{role}</option>)}
                        </select>
                        <button disabled={addMember.isPending || !memberForm.email} className="btn-primary w-full !min-h-9 text-xs">{addMember.isPending ? "Sending…" : "Send invitation"}</button>
                        {addMember.error && <div className="form-error">{addMember.error.message}</div>}
                      </form>
                    </>
                  ) : (
                    <div className="text-xs leading-5 subtle-text">Company owners and admins manage workspace access.</div>
                  )}
                </aside>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
