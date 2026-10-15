"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BriefcaseBusiness,
  CalendarPlus,
  Check,
  Mail,
  ChevronRight,
  Plus,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Empty, Status } from "@/components/ui";
import {
  SESSION_PRESETS,
  SESSION_TOOL_LABELS,
  presetByValue,
  type SessionTool,
} from "@/lib/session-workspaces";

const applicationStages = [
  "APPLIED",
  "REVIEWING",
  "PROOF_SESSION",
  "FINAL_REVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
] as const;

function pretty(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function CompanyJobs() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [sessionApplication, setSessionApplication] = useState<any | null>(null);
  const [notice, setNotice] = useState("");
  const [inviteForm, setInviteForm] = useState({ email: "", message: "" });
  const defaultPreset = presetByValue("GENERAL");
  const [form, setForm] = useState({
    companyId: "",
    title: "",
    description: "",
    location: "",
    country: "",
    workplaceType: "HYBRID",
    employmentType: "FULL_TIME",
    seniority: "",
    salaryMin: "",
    salaryMax: "",
    salaryCurrency: "USD",
    skills: "",
    closesAt: "",
    status: "OPEN",
  });
  const [sessionForm, setSessionForm] = useState({
    workspacePreset: defaultPreset.value,
    industry: defaultPreset.industry,
    enabledTools: defaultPreset.tools as SessionTool[],
    description: "",
    scheduledFor: "",
  });

  const { data: workspace = [] } = useQuery({
    queryKey: ["company-workspace"],
    queryFn: () => api.get<any[]>("/api/company/workspace"),
  });
  const hiringCompanies = workspace.filter((company: any) => company.canHire);

  const { data: jobs = [] } = useQuery({
    queryKey: ["company-jobs"],
    queryFn: () => api.get<any[]>("/api/jobs/company"),
  });

  const selectedJob = useMemo(
    () => jobs.find((job: any) => job.id === selectedJobId) ?? jobs[0] ?? null,
    [jobs, selectedJobId],
  );

  const create = useMutation({
    mutationFn: () =>
      api.post("/api/jobs", {
        companyId: form.companyId,
        title: form.title,
        description: form.description,
        location: form.location,
        country: form.country || null,
        workplaceType: form.workplaceType,
        employmentType: form.employmentType,
        seniority: form.seniority || null,
        salaryMin: form.salaryMin ? Number(form.salaryMin) : null,
        salaryMax: form.salaryMax ? Number(form.salaryMax) : null,
        salaryCurrency: form.salaryMin || form.salaryMax ? form.salaryCurrency : null,
        skills: form.skills.split(",").map((item) => item.trim()).filter(Boolean),
        closesAt: form.closesAt ? new Date(form.closesAt).toISOString() : null,
        status: form.status,
      }),
    onSuccess: async () => {
      setOpen(false);
      setForm({
        companyId: "",
        title: "",
        description: "",
        location: "",
        country: "",
        workplaceType: "HYBRID",
        employmentType: "FULL_TIME",
        seniority: "",
        salaryMin: "",
        salaryMax: "",
        salaryCurrency: "USD",
        skills: "",
        closesAt: "",
        status: "OPEN",
      });
      setNotice("Job created.");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["company-jobs"] }),
        qc.invalidateQueries({ queryKey: ["jobs"] }),
      ]);
    },
  });

  const updateJob = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/api/jobs/${id}`, { status }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["company-jobs"] }),
        qc.invalidateQueries({ queryKey: ["jobs"] }),
      ]);
    },
  });

  const updateApplication = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/api/jobs/applications/${id}`, { status }),
    onSuccess: async () => {
      setNotice("Application stage updated.");
      await qc.invalidateQueries({ queryKey: ["company-jobs"] });
    },
  });

  const inviteToJob = useMutation({
    mutationFn: () =>
      api.post(`/api/jobs/${selectedJob.id}/invitations`, {
        email: inviteForm.email.trim(),
        message: inviteForm.message.trim() || null,
      }),
    onSuccess: () => {
      setNotice("Job invitation sent.");
      setInviteForm({ email: "", message: "" });
    },
  });

  const createSession = useMutation({
    mutationFn: () =>
      api.post(`/api/jobs/applications/${sessionApplication.id}/session`, {
        industry: sessionForm.industry,
        workspacePreset: sessionForm.workspacePreset,
        enabledTools: sessionForm.enabledTools,
        description: sessionForm.description,
        scheduledFor: sessionForm.scheduledFor
          ? new Date(sessionForm.scheduledFor).toISOString()
          : null,
      }),
    onSuccess: async (room: any) => {
      setSessionApplication(null);
      setNotice("Proof Session created and candidate invited.");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["company-jobs"] }),
        qc.invalidateQueries({ queryKey: ["sessions"] }),
      ]);
      window.location.href = `/rooms/${room.id}`;
    },
  });

  function choosePreset(value: string) {
    const preset = presetByValue(value);
    setSessionForm((current) => ({
      ...current,
      workspacePreset: preset.value,
      industry: preset.industry,
      enabledTools: preset.tools,
    }));
  }

  function toggleTool(tool: SessionTool) {
    setSessionForm((current) => ({
      ...current,
      workspacePreset: "CUSTOM",
      enabledTools: current.enabledTools.includes(tool)
        ? current.enabledTools.filter((item) => item !== tool)
        : [...current.enabledTools, tool],
    }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  if (!hiringCompanies.length) {
    return (
      <Empty
        title="No hiring workspace"
        description="You need Recruiter, Hiring Manager, Admin, or Owner access in a company before creating jobs."
        action={<Link href="/companies" className="btn-secondary">Open companies</Link>}
      />
    );
  }

  return (
    <div className="space-y-4">
      {notice && (
        <div className="flex items-center justify-between rounded-md border px-3 py-2 text-xs" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
          <span className="flex items-center gap-2"><Check size={14} style={{ color: "var(--success)" }} /> {notice}</span>
          <button type="button" onClick={() => setNotice("")}><X size={14} /></button>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Jobs & applications</h2>
          <p className="mt-1 text-xs subtle-text">Publish opportunities and move candidates from application to demonstrated work.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="btn-primary">
          <Plus size={15} /> New job
        </button>
      </div>

      {open && (
        <section className="section-card">
          <div className="section-card-header">
            <div>
              <h2>Create job</h2>
              <p>This opportunity will belong to the selected company profile.</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="btn-quiet !min-h-8 !px-2"><X size={15} /></button>
          </div>
          <form onSubmit={submit} className="p-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="label">Company</label>
                <select required className="input" value={form.companyId} onChange={(e) => setForm({ ...form, companyId: e.target.value })}>
                  <option value="">Choose company</option>
                  {hiringCompanies.map((company: any) => <option key={company.id} value={company.id}>{company.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Job title</label>
                <input required minLength={3} className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Senior Backend Engineer" />
              </div>
              <div>
                <label className="label">Location</label>
                <input required className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Lahore, Pakistan" />
              </div>
              <div>
                <label className="label">Country</label>
                <input className="input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Pakistan" />
              </div>
              <div>
                <label className="label">Workplace</label>
                <select className="input" value={form.workplaceType} onChange={(e) => setForm({ ...form, workplaceType: e.target.value })}>
                  <option value="ONSITE">On-site</option>
                  <option value="HYBRID">Hybrid</option>
                  <option value="REMOTE">Remote</option>
                </select>
              </div>
              <div>
                <label className="label">Employment</label>
                <select className="input" value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })}>
                  <option value="FULL_TIME">Full-time</option>
                  <option value="PART_TIME">Part-time</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="INTERNSHIP">Internship</option>
                  <option value="TEMPORARY">Temporary</option>
                </select>
              </div>
              <div>
                <label className="label">Seniority</label>
                <input className="input" value={form.seniority} onChange={(e) => setForm({ ...form, seniority: e.target.value })} placeholder="Senior / Lead / Entry level" />
              </div>
              <div>
                <label className="label">Skills <span className="label-optional">comma separated</span></label>
                <input className="input" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} placeholder="PostgreSQL, APIs, System Design" />
              </div>
              <div className="md:col-span-2">
                <label className="label">Description</label>
                <textarea required minLength={40} className="input min-h-40 resize-y" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Role, responsibilities, what good work looks like, and what the person will own…" />
              </div>
              <div className="grid grid-cols-[1fr_1fr_90px] gap-2 md:col-span-2">
                <div>
                  <label className="label">Salary min</label>
                  <input type="number" min={0} className="input" value={form.salaryMin} onChange={(e) => setForm({ ...form, salaryMin: e.target.value })} />
                </div>
                <div>
                  <label className="label">Salary max</label>
                  <input type="number" min={0} className="input" value={form.salaryMax} onChange={(e) => setForm({ ...form, salaryMax: e.target.value })} />
                </div>
                <div>
                  <label className="label">Currency</label>
                  <input className="input uppercase" maxLength={3} value={form.salaryCurrency} onChange={(e) => setForm({ ...form, salaryCurrency: e.target.value.toUpperCase() })} />
                </div>
              </div>
              <div>
                <label className="label">Applications close <span className="label-optional">optional</span></label>
                <input type="datetime-local" className="input" value={form.closesAt} onChange={(e) => setForm({ ...form, closesAt: e.target.value })} />
              </div>
              <div>
                <label className="label">Publish</label>
                <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="OPEN">Publish now</option>
                  <option value="DRAFT">Save as draft</option>
                </select>
              </div>
            </div>
            {create.error && <div className="form-error mt-4">{create.error.message}</div>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
              <button disabled={create.isPending} className="btn-primary">{create.isPending ? "Creating…" : "Create job"}</button>
            </div>
          </form>
        </section>
      )}

      {jobs.length ? (
        <div className="grid gap-4 lg:grid-cols-[330px_1fr]">
          <section className="section-card self-start overflow-hidden">
            {jobs.map((job: any) => {
              const active = selectedJob?.id === job.id;
              return (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => setSelectedJobId(job.id)}
                  className="flex w-full items-center justify-between gap-3 border-b p-4 text-left last:border-b-0"
                  style={{ borderColor: "var(--line)", background: active ? "var(--surface-2)" : undefined }}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{job.title}</div>
                    <div className="mt-1 truncate text-[10px] subtle-text">{job.company.name} · {job.applications.length} applicants</div>
                    <div className="mt-2"><Status tone={job.status === "OPEN" ? "live" : "neutral"}>{pretty(job.status)}</Status></div>
                  </div>
                  <ChevronRight size={14} className="subtle-text" />
                </button>
              );
            })}
          </section>

          {selectedJob && (
            <section className="section-card">
              <div className="section-card-header">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2>{selectedJob.title}</h2>
                    <Status tone={selectedJob.status === "OPEN" ? "live" : "neutral"}>{pretty(selectedJob.status)}</Status>
                  </div>
                  <p>{selectedJob.company.name} · {selectedJob.location} · {selectedJob.applications.length} applicants</p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/jobs/${selectedJob.id}`} className="btn-secondary !min-h-8 !text-[11px]">View listing</Link>
                  {selectedJob.status === "DRAFT" && (
                    <button type="button" onClick={() => updateJob.mutate({ id: selectedJob.id, status: "OPEN" })} className="btn-primary !min-h-8 !text-[11px]">Publish</button>
                  )}
                  {selectedJob.status === "OPEN" && (
                    <button type="button" onClick={() => updateJob.mutate({ id: selectedJob.id, status: "CLOSED" })} className="btn-secondary !min-h-8 !text-[11px]">Close</button>
                  )}
                </div>
              </div>

              {selectedJob.status === "OPEN" && (
                <div className="border-b p-4" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Mail size={14} /> Invite someone to this job
                  </div>
                  <p className="mt-1 text-[10px] subtle-text">
                    Send the opportunity to any email address. They can create a Proof profile from the invitation if they do not have one yet.
                  </p>
                  <div className="mt-3 grid gap-2 lg:grid-cols-[220px_1fr_auto]">
                    <input
                      type="email"
                      className="input !min-h-9 text-xs"
                      placeholder="candidate@example.com"
                      value={inviteForm.email}
                      onChange={(event) => setInviteForm({ ...inviteForm, email: event.target.value })}
                    />
                    <input
                      className="input !min-h-9 text-xs"
                      placeholder="Optional personal note"
                      value={inviteForm.message}
                      onChange={(event) => setInviteForm({ ...inviteForm, message: event.target.value })}
                    />
                    <button
                      type="button"
                      disabled={!inviteForm.email.trim() || inviteToJob.isPending}
                      onClick={() => inviteToJob.mutate()}
                      className="btn-secondary !min-h-9 !text-xs"
                    >
                      {inviteToJob.isPending ? "Sending…" : "Send invitation"}
                    </button>
                  </div>
                  {inviteToJob.error && <div className="form-error mt-3">{inviteToJob.error.message}</div>}
                </div>
              )}

              {selectedJob.applications.length ? (
                selectedJob.applications.map((application: any) => (
                  <div key={application.id} className="border-b p-4 last:border-b-0" style={{ borderColor: "var(--line)" }}>
                    <div className="grid gap-4 xl:grid-cols-[1fr_190px_170px] xl:items-center">
                      <Link href={`/profile/${application.user.id}`} className="flex min-w-0 items-center gap-3">
                        <Avatar name={application.user.name} src={application.user.avatarUrl} size="md" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{application.user.name}</div>
                          <div className="mt-1 truncate text-xs subtle-text">{application.user.headline || application.user.currentTitle || "Proof member"}</div>
                          <div className="mt-1 text-[10px] subtle-text">
                            {[application.user.currentCompany, application.user.location || application.user.country].filter(Boolean).join(" · ")}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1">
                            {application.user.skills.slice(0, 4).map((item: any) => <Badge key={item.skillId}>{item.skill.name}</Badge>)}
                          </div>
                        </div>
                      </Link>

                      <select
                        className="input !min-h-9 text-xs"
                        value={application.status}
                        disabled={application.status === "WITHDRAWN"}
                        onChange={(event) => updateApplication.mutate({ id: application.id, status: event.target.value })}
                      >
                        {applicationStages.map((stage) => <option key={stage} value={stage}>{pretty(stage)}</option>)}
                        {application.status === "WITHDRAWN" && <option value="WITHDRAWN">Withdrawn</option>}
                      </select>

                      <div className="flex flex-wrap justify-start gap-2 xl:justify-end">
                        {application.room ? (
                          <Link href={`/rooms/${application.room.id}`} className="btn-primary !min-h-8 !text-[11px]">
                            Proof Session
                          </Link>
                        ) : (
                          !["REJECTED", "WITHDRAWN", "HIRED"].includes(application.status) && (
                            <button
                              type="button"
                              onClick={() => {
                                setSessionApplication(application);
                                const preset = presetByValue("GENERAL");
                                setSessionForm({
                                  workspacePreset: preset.value,
                                  industry: selectedJob.company.industry || preset.industry,
                                  enabledTools: preset.tools,
                                  description: "",
                                  scheduledFor: "",
                                });
                              }}
                              className="btn-secondary !min-h-8 !text-[11px]"
                            >
                              <CalendarPlus size={13} /> Proof Session
                            </button>
                          )
                        )}
                        <div className="min-w-16 text-right">
                          <div className="text-sm font-semibold">{Number(application.user.globalScore).toFixed(1)}</div>
                          <div className="text-[9px] subtle-text">Proof score</div>
                        </div>
                      </div>
                    </div>

                    {application.coverNote && (
                      <div className="mt-3 rounded-md border p-3 text-xs leading-5 subtle-text" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
                        {application.coverNote}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="p-8 text-center">
                  <BriefcaseBusiness size={22} className="mx-auto subtle-text" />
                  <div className="mt-3 text-sm font-semibold">No applicants yet</div>
                  <div className="mt-1 text-xs subtle-text">Applications will appear here with the candidate’s Proof identity and evidence.</div>
                </div>
              )}
            </section>
          )}
        </div>
      ) : (
        <Empty title="No jobs yet" description="Create your first company opportunity to start receiving applications." action={<button onClick={() => setOpen(true)} className="btn-primary">Create job</button>} />
      )}

      {sessionApplication && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <section className="section-card w-full max-w-2xl shadow-xl">
            <div className="section-card-header">
              <div>
                <h2>Invite {sessionApplication.user.name} to a Proof Session</h2>
                <p>Customize the workspace for this role. Only selected tools will exist in the session.</p>
              </div>
              <button type="button" onClick={() => setSessionApplication(null)} className="btn-quiet !min-h-8 !px-2"><X size={15} /></button>
            </div>

            <div className="p-4">
              <div className="grid gap-2 sm:grid-cols-2">
                {SESSION_PRESETS.map((preset) => {
                  const active = sessionForm.workspacePreset === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => choosePreset(preset.value)}
                      className="rounded-md border p-3 text-left"
                      style={{ borderColor: active ? "var(--brand)" : "var(--line)", background: active ? "var(--brand-soft)" : "var(--surface)" }}
                    >
                      <div className="text-xs font-semibold">{preset.label}</div>
                      <p className="mt-1 text-[10px] leading-4 subtle-text">{preset.description}</p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4">
                <label className="label">Workspace tools</label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(Object.keys(SESSION_TOOL_LABELS) as SessionTool[]).map((tool) => (
                    <label key={tool} className="flex items-center gap-2 rounded-md border px-3 py-2 text-xs" style={{ borderColor: "var(--line)" }}>
                      <input type="checkbox" checked={sessionForm.enabledTools.includes(tool)} onChange={() => toggleTool(tool)} />
                      {SESSION_TOOL_LABELS[tool]}
                    </label>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <label className="label">Schedule <span className="label-optional">optional</span></label>
                <input
                  type="datetime-local"
                  className="input"
                  value={sessionForm.scheduledFor}
                  onChange={(event) => setSessionForm({ ...sessionForm, scheduledFor: event.target.value })}
                />
                <p className="mt-1 text-[10px] subtle-text">The candidate will see this time in the invitation email and invite page.</p>
              </div>

              <div className="mt-4">
                <label className="label">Session brief <span className="label-optional">optional</span></label>
                <textarea
                  className="input min-h-24 resize-y"
                  value={sessionForm.description}
                  onChange={(event) => setSessionForm({ ...sessionForm, description: event.target.value })}
                  placeholder="What should this session evaluate?"
                />
              </div>

              {createSession.error && <div className="form-error mt-4">{createSession.error.message}</div>}

              <div className="mt-5 flex justify-end gap-2">
                <button type="button" onClick={() => setSessionApplication(null)} className="btn-secondary">Cancel</button>
                <button
                  type="button"
                  disabled={createSession.isPending || sessionForm.enabledTools.length === 0}
                  onClick={() => createSession.mutate()}
                  className="btn-primary"
                >
                  {createSession.isPending ? "Creating…" : "Create & invite"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
