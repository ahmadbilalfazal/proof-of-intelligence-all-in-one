"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  BookmarkCheck,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  Clock3,
  ExternalLink,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Empty, SectionHeader, Status } from "@/components/ui";

function pretty(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [coverNote, setCoverNote] = useState("");

  const { data: job, isLoading, error } = useQuery({
    queryKey: ["job", id],
    queryFn: () => api.get<any>(`/api/jobs/${id}`),
  });

  const apply = useMutation({
    mutationFn: () => api.post(`/api/jobs/${id}/apply`, { coverNote: coverNote || null }),
    onSuccess: async () => {
      setCoverNote("");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["job", id] }),
        qc.invalidateQueries({ queryKey: ["jobs"] }),
        qc.invalidateQueries({ queryKey: ["my-job-applications"] }),
      ]);
    },
  });

  const save = useMutation({
    mutationFn: () =>
      job.viewer?.saved
        ? api.delete(`/api/jobs/${id}/save`)
        : api.post(`/api/jobs/${id}/save`),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["job", id] }),
        qc.invalidateQueries({ queryKey: ["jobs"] }),
        qc.invalidateQueries({ queryKey: ["saved-jobs"] }),
      ]);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!job?.viewer?.application) apply.mutate();
  }

  if (isLoading) return <div className="text-sm subtle-text">Loading opportunity…</div>;
  if (error || !job) {
    return <Empty title="Job not found" description="This opportunity may have closed or been removed." />;
  }

  const application = job.viewer?.application;
  const salary =
    job.salaryMin != null || job.salaryMax != null
      ? `${job.salaryCurrency || ""} ${job.salaryMin ?? "—"}${job.salaryMax != null ? `–${job.salaryMax}` : ""}`
      : null;

  return (
    <div className="two-column-main">
      <main className="space-y-4">
        <section className="section-card p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
            <div className="flex min-w-0 gap-4">
              <Avatar name={job.company.name} src={job.company.logoUrl} size="lg" className="!rounded-md" />
              <div className="min-w-0">
                <h1 className="text-2xl font-bold tracking-[-0.035em]">{job.title}</h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm subtle-text">
                  <Link href={`/companies/${job.company.slug}`} className="link-blue">{job.company.name}</Link>
                  {job.company.verifiedAt && <CheckCircle2 size={13} style={{ color: "var(--success)" }} />}
                  <span>·</span>
                  <span>{job.location}</span>
                  <span>·</span>
                  <span>{pretty(job.workplaceType)}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge>{pretty(job.employmentType)}</Badge>
                  {job.seniority && <Badge>{job.seniority}</Badge>}
                  {salary && <Badge>{salary}</Badge>}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => save.mutate()}
              className="btn-secondary"
            >
              {job.viewer?.saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
              {job.viewer?.saved ? "Saved" : "Save"}
            </button>
          </div>

          {application && (
            <div className="mt-5 flex flex-wrap items-center gap-2 rounded-md border p-3" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
              <span className="text-xs font-semibold">Your application</span>
              <Status tone={application.status === "REJECTED" ? "danger" : application.status === "HIRED" ? "success" : application.status === "PROOF_SESSION" ? "live" : "neutral"}>
                {pretty(application.status)}
              </Status>
              {application.roomId && (
                <Link href={`/rooms/${application.roomId}`} className="ml-auto btn-primary !min-h-8 !text-[11px]">
                  Open Proof Session
                </Link>
              )}
            </div>
          )}
        </section>

        <section className="section-card">
          <SectionHeader title="About the role" />
          <div className="p-5">
            <p className="whitespace-pre-wrap text-sm leading-7">{job.description}</p>
          </div>
        </section>

        {(job.skills ?? []).length > 0 && (
          <section className="section-card">
            <SectionHeader title="Skills" description="Skills the company considers relevant for this role." />
            <div className="flex flex-wrap gap-2 p-4">
              {job.skills.map((skill: string) => <Badge key={skill}>{skill}</Badge>)}
            </div>
          </section>
        )}

        {!application && job.status === "OPEN" && !job.viewer?.canManage && (
          <section className="section-card">
            <SectionHeader title="Apply with your Proof profile" description="Your professional profile, skills, and demonstrated evidence are included automatically." />
            <form onSubmit={submit} className="p-4">
              <label className="label">Note to the hiring team <span className="label-optional">optional</span></label>
              <textarea
                className="input min-h-32 resize-y"
                value={coverNote}
                onChange={(event) => setCoverNote(event.target.value)}
                placeholder="Why are you interested in this opportunity?"
              />
              {apply.error && <div className="form-error mt-3">{apply.error.message}</div>}
              <div className="mt-4 flex justify-end">
                <button disabled={apply.isPending} className="btn-primary">
                  <BriefcaseBusiness size={15} />
                  {apply.isPending ? "Applying…" : "Apply with Proof"}
                </button>
              </div>
            </form>
          </section>
        )}

        {job.viewer?.canManage && (
          <section className="section-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">You manage hiring for this company</div>
                <div className="mt-1 text-xs subtle-text">Open the company workspace to review applicants and move them through the pipeline.</div>
              </div>
              <Link href="/company" className="btn-primary">Open hiring workspace</Link>
            </div>
          </section>
        )}
      </main>

      <aside className="space-y-4">
        <section className="section-card p-4">
          <div className="flex items-center gap-3">
            <Avatar name={job.company.name} src={job.company.logoUrl} size="md" className="!rounded-md" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <span className="truncate">{job.company.name}</span>
                {job.company.verifiedAt && <ShieldCheck size={13} style={{ color: "var(--success)" }} />}
              </div>
              <div className="mt-1 text-[10px] subtle-text">{job.company.industry || "Company on Proof"}</div>
            </div>
          </div>

          {job.company.tagline && <p className="mt-4 text-xs leading-5 subtle-text">{job.company.tagline}</p>}

          <div className="mt-4 space-y-2 text-xs">
            {job.company.headquarters && <div className="flex items-center gap-2"><MapPin size={13} className="subtle-text" /> {job.company.headquarters}</div>}
            <div className="flex items-center gap-2"><Building2 size={13} className="subtle-text" /> {job._count.applications} applications</div>
            {job.closesAt && <div className="flex items-center gap-2"><Clock3 size={13} className="subtle-text" /> Closes {new Date(job.closesAt).toLocaleDateString()}</div>}
          </div>

          <Link href={`/companies/${job.company.slug}`} className="mt-4 inline-flex items-center gap-1.5 text-xs link-blue">
            View company <ExternalLink size={12} />
          </Link>
        </section>

        <section className="section-card p-4">
          <div className="text-xs font-semibold">How applications work on Proof</div>
          <p className="mt-2 text-xs leading-5 subtle-text">
            Companies review your profile and demonstrated evidence first. If they need to evaluate you further, they can invite you to a private Proof Session built for this role.
          </p>
        </section>
      </aside>
    </div>
  );
}
