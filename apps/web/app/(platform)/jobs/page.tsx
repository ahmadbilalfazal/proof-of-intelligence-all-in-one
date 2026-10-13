"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  BookmarkCheck,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  MapPin,
  Search,
} from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Empty, PageHeader, Status } from "@/components/ui";

type Tab = "discover" | "applications" | "saved";

function pretty(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function salary(job: any) {
  if (job.salaryMin == null && job.salaryMax == null) return null;
  const currency = job.salaryCurrency || "";
  if (job.salaryMin != null && job.salaryMax != null) {
    return `${currency} ${job.salaryMin.toLocaleString()}–${job.salaryMax.toLocaleString()}`;
  }
  return `${currency} ${(job.salaryMin ?? job.salaryMax).toLocaleString()}`;
}

function JobRow({ job, onSave }: { job: any; onSave: (job: any) => void }) {
  return (
    <div className="grid gap-4 border-b p-4 last:border-b-0 md:grid-cols-[1fr_180px_42px] md:items-center" style={{ borderColor: "var(--line)" }}>
      <Link href={`/jobs/${job.id}`} className="flex min-w-0 items-start gap-3">
        <Avatar name={job.company.name} src={job.company.logoUrl} size="md" className="!rounded-md" />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{job.title}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs subtle-text">
            <span>{job.company.name}</span>
            <span>·</span>
            <span>{job.location}</span>
            <span>·</span>
            <span>{pretty(job.workplaceType)}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            <Badge>{pretty(job.employmentType)}</Badge>
            {job.seniority && <Badge>{job.seniority}</Badge>}
            {(job.skills ?? []).slice(0, 4).map((skill: string) => <Badge key={skill}>{skill}</Badge>)}
          </div>
          {job.viewer?.application && (
            <div className="mt-2">
              <Status tone={job.viewer.application.status === "REJECTED" ? "danger" : job.viewer.application.status === "HIRED" ? "success" : "neutral"}>
                {pretty(job.viewer.application.status)}
              </Status>
            </div>
          )}
        </div>
      </Link>

      <div className="text-xs md:text-right">
        {salary(job) && <div className="font-medium">{salary(job)}</div>}
        <div className="mt-1 text-[10px] subtle-text">
          {job.publishedAt ? `Posted ${new Date(job.publishedAt).toLocaleDateString()}` : "Recently added"}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSave(job)}
        className="grid h-9 w-9 place-items-center rounded-md border"
        style={{ borderColor: "var(--line)" }}
        aria-label={job.viewer?.saved ? "Remove saved job" : "Save job"}
      >
        {job.viewer?.saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
      </button>
    </div>
  );
}

function JobsContent() {
  const params = useSearchParams();
  const qc = useQueryClient();
  const initial = params.get("tab");
  const [tab, setTab] = useState<Tab>(
    initial === "applications" || initial === "saved" ? initial : "discover",
  );
  const [q, setQ] = useState("");
  const [location, setLocation] = useState("");
  const [workplaceType, setWorkplaceType] = useState("");
  const [employmentType, setEmploymentType] = useState("");

  const { data: jobs = [] } = useQuery({
    queryKey: ["jobs", q, location, workplaceType, employmentType],
    queryFn: () =>
      api.get<any[]>(
        `/api/jobs?q=${encodeURIComponent(q)}&location=${encodeURIComponent(location)}&workplaceType=${encodeURIComponent(workplaceType)}&employmentType=${encodeURIComponent(employmentType)}`,
      ),
  });

  const { data: applications = [] } = useQuery({
    queryKey: ["my-job-applications"],
    queryFn: () => api.get<any[]>("/api/jobs/mine/applications"),
  });

  const { data: saved = [] } = useQuery({
    queryKey: ["saved-jobs"],
    queryFn: () => api.get<any[]>("/api/jobs/mine/saved"),
  });

  const save = useMutation({
    mutationFn: async (job: any) => {
      if (job.viewer?.saved) return api.delete(`/api/jobs/${job.id}/save`);
      return api.post(`/api/jobs/${job.id}/save`);
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["jobs"] }),
        qc.invalidateQueries({ queryKey: ["saved-jobs"] }),
        qc.invalidateQueries({ queryKey: ["job"] }),
      ]);
    },
  });

  return (
    <>
      <PageHeader
        title="Jobs"
        description="Find opportunities where your Proof profile and demonstrated work can speak for you."
      />

      <div className="mb-4 flex gap-1 overflow-x-auto border-b" style={{ borderColor: "var(--line)" }}>
        {[
          ["discover", "Discover"],
          ["applications", `Applications${applications.length ? ` (${applications.length})` : ""}`],
          ["saved", `Saved${saved.length ? ` (${saved.length})` : ""}`],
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

      {tab === "discover" && (
        <>
          <section className="section-card mb-4 p-3">
            <div className="grid gap-2 lg:grid-cols-[1fr_210px_170px_180px]">
              <label className="flex min-h-10 items-center gap-2 rounded-md border px-3" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
                <Search size={15} className="subtle-text" />
                <input
                  className="min-w-0 flex-1 border-0 bg-transparent text-sm outline-none"
                  placeholder="Role, company, or keyword"
                  value={q}
                  onChange={(event) => setQ(event.target.value)}
                />
              </label>
              <label className="flex min-h-10 items-center gap-2 rounded-md border px-3" style={{ borderColor: "var(--line)" }}>
                <MapPin size={14} className="subtle-text" />
                <input
                  className="min-w-0 flex-1 border-0 bg-transparent text-sm outline-none"
                  placeholder="Location"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                />
              </label>
              <select className="input" value={workplaceType} onChange={(event) => setWorkplaceType(event.target.value)}>
                <option value="">Any workplace</option>
                <option value="REMOTE">Remote</option>
                <option value="HYBRID">Hybrid</option>
                <option value="ONSITE">On-site</option>
              </select>
              <select className="input" value={employmentType} onChange={(event) => setEmploymentType(event.target.value)}>
                <option value="">Any employment</option>
                <option value="FULL_TIME">Full-time</option>
                <option value="PART_TIME">Part-time</option>
                <option value="CONTRACT">Contract</option>
                <option value="INTERNSHIP">Internship</option>
                <option value="TEMPORARY">Temporary</option>
              </select>
            </div>
          </section>

          {jobs.length ? (
            <section className="section-card">
              {jobs.map((job: any) => <JobRow key={job.id} job={job} onSave={(value) => save.mutate(value)} />)}
            </section>
          ) : (
            <Empty title="No matching jobs" description="Try broadening your search or filters." />
          )}
        </>
      )}

      {tab === "applications" && (
        applications.length ? (
          <section className="section-card">
            {applications.map((application: any) => (
              <div key={application.id} className="border-b p-4 last:border-b-0" style={{ borderColor: "var(--line)" }}>
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <Link href={`/jobs/${application.job.id}`} className="flex min-w-0 items-start gap-3">
                    <Avatar name={application.job.company.name} src={application.job.company.logoUrl} size="md" className="!rounded-md" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{application.job.title}</div>
                      <div className="mt-1 text-xs subtle-text">{application.job.company.name} · {application.job.location}</div>
                      <div className="mt-2 text-[10px] subtle-text">
                        Applied {new Date(application.appliedAt).toLocaleDateString()}
                      </div>
                    </div>
                  </Link>
                  <div className="flex flex-wrap items-center gap-2">
                    <Status tone={application.status === "REJECTED" ? "danger" : application.status === "HIRED" ? "success" : application.status === "PROOF_SESSION" ? "live" : "neutral"}>
                      {pretty(application.status)}
                    </Status>
                    {application.room && (
                      <Link href={`/rooms/${application.room.id}`} className="btn-secondary !min-h-8 !text-[11px]">
                        <CalendarClock size={13} /> Proof Session
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </section>
        ) : (
          <Empty
            title="No applications yet"
            description="When you apply with your Proof profile, you can track every stage here."
            action={<button type="button" onClick={() => setTab("discover")} className="btn-primary">Explore jobs</button>}
          />
        )
      )}

      {tab === "saved" && (
        saved.length ? (
          <section className="section-card">
            {saved.map((item: any) => {
              const job = {
                ...item.job,
                viewer: { saved: true, application: null },
              };
              return <JobRow key={item.jobId} job={job} onSave={(value) => save.mutate(value)} />;
            })}
          </section>
        ) : (
          <Empty
            title="No saved jobs"
            description="Save opportunities you want to come back to."
            action={<button type="button" onClick={() => setTab("discover")} className="btn-secondary">Browse jobs</button>}
          />
        )
      )}
    </>
  );
}

export default function JobsPage() {
  return (
    <Suspense fallback={<div className="text-sm subtle-text">Loading jobs…</div>}>
      <JobsContent />
    </Suspense>
  );
}
