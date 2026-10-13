"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Check,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Pencil,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, SectionHeader } from "@/components/ui";

export default function CompanyProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: "",
    tagline: "",
    description: "",
    logoUrl: "",
    coverUrl: "",
    website: "",
    industry: "",
    headquarters: "",
    companySize: "",
    foundedYear: "",
  });

  const { data: company } = useQuery({
    queryKey: ["company-profile", slug],
    queryFn: () => api.get<any>(`/api/company/profile/${slug}`),
  });

  const { data: relationship } = useQuery({
    queryKey: ["company-relationship", company?.id],
    queryFn: () => api.get<any>(`/api/company/companies/${company.id}/relationship`),
    enabled: Boolean(company?.id),
  });

  const { data: workspace = [] } = useQuery({
    queryKey: ["company-workspace", "profile"],
    queryFn: () => api.get<any[]>("/api/company/workspace"),
  });

  const mine = company ? workspace.find((item: any) => item.id === company.id) : null;

  useEffect(() => {
    if (!company) return;
    setForm({
      name: company.name ?? "",
      tagline: company.tagline ?? "",
      description: company.description ?? "",
      logoUrl: company.logoUrl ?? "",
      coverUrl: company.coverUrl ?? "",
      website: company.website ?? "",
      industry: company.industry ?? "",
      headquarters: company.headquarters ?? "",
      companySize: company.companySize ?? "",
      foundedYear: company.foundedYear ? String(company.foundedYear) : "",
    });
  }, [company]);

  const save = useMutation({
    mutationFn: () =>
      api.patch(`/api/company/companies/${company.id}`, {
        name: form.name,
        tagline: form.tagline || null,
        description: form.description || null,
        logoUrl: form.logoUrl || null,
        coverUrl: form.coverUrl || null,
        website: form.website || null,
        industry: form.industry || null,
        headquarters: form.headquarters || null,
        companySize: form.companySize || null,
        foundedYear: form.foundedYear ? Number(form.foundedYear) : null,
      }),
    onSuccess: async () => {
      setEditing(false);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["company-profile", slug] }),
        qc.invalidateQueries({ queryKey: ["company-workspace"] }),
        qc.invalidateQueries({ queryKey: ["companies"] }),
      ]);
    },
  });

  const requestJoin = useMutation({
    mutationFn: () => api.post(`/api/company/companies/${company.id}/join-request`, {}),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["company-relationship", company.id] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  if (!company) return <div className="text-sm subtle-text">Loading company…</div>;

  return (
    <>
      <section className="section-card overflow-hidden">
        <div
          className="h-32"
          style={{
            background: company.coverUrl
              ? `center/cover url("${company.coverUrl}")`
              : "linear-gradient(120deg, #d9e3ed, #eef2f5)",
          }}
        />
        <div className="px-5 pb-5 sm:px-7">
          <div className="-mt-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex min-w-0 items-end gap-4">
              <div className="rounded-lg border-4 border-[var(--surface)] bg-[var(--surface)]">
                <Avatar name={company.name} src={company.logoUrl} size="xl" className="!rounded-md" />
              </div>
              <div className="min-w-0 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-[-0.035em]">{company.name}</h1>
                  {company.verifiedAt && <Badge><CheckCircle2 size={11} /> Verified company</Badge>}
                </div>
                <p className="mt-1 text-sm subtle-text">{company.tagline || company.industry || "Company on Proof"}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {mine?.canManage && (
                <button type="button" onClick={() => setEditing(true)} className="btn-secondary">
                  <Pencil size={14} /> Edit company
                </button>
              )}
              {mine ? (
                <Link href="/company" className="btn-primary">
                  <Building2 size={15} /> Open workspace
                </Link>
              ) : relationship?.joinRequestStatus === "PENDING" ? (
                <button type="button" className="btn-secondary" disabled>
                  Request pending
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => requestJoin.mutate()}
                  disabled={requestJoin.isPending}
                  className="btn-primary"
                >
                  <UserPlus size={15} /> {requestJoin.isPending ? "Requesting…" : "Request to join"}
                </button>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs subtle-text">
            {company.industry && <span>{company.industry}</span>}
            {company.headquarters && <span className="flex items-center gap-1"><MapPin size={12} /> {company.headquarters}</span>}
            {company.companySize && <span>{company.companySize} employees</span>}
            <span>{company._count.members} people on Proof</span>
          </div>
        </div>
      </section>

      {editing && mine?.canManage && (
        <section className="section-card mt-4">
          <div className="section-card-header">
            <div>
              <h2>Edit company profile</h2>
              <p>These details appear on the public company identity across Proof.</p>
            </div>
            <button type="button" onClick={() => setEditing(false)} className="btn-quiet !min-h-8 !px-2"><X size={15} /></button>
          </div>
          <form onSubmit={submit} className="p-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="label">Company name</label>
                <input className="input" required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="label">Industry</label>
                <input className="input" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <label className="label">Tagline</label>
                <input className="input" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <label className="label">About</label>
                <textarea className="input min-h-28 resize-y" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div>
                <label className="label">Headquarters</label>
                <input className="input" value={form.headquarters} onChange={(e) => setForm({ ...form, headquarters: e.target.value })} />
              </div>
              <div>
                <label className="label">Company size</label>
                <input className="input" value={form.companySize} onChange={(e) => setForm({ ...form, companySize: e.target.value })} />
              </div>
              <div>
                <label className="label">Website</label>
                <input className="input" type="url" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
              </div>
              <div>
                <label className="label">Founded</label>
                <input className="input" type="number" min={1800} max={2100} value={form.foundedYear} onChange={(e) => setForm({ ...form, foundedYear: e.target.value })} />
              </div>
              <div>
                <label className="label">Logo URL</label>
                <input className="input" type="url" value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} />
              </div>
              <div>
                <label className="label">Cover image URL</label>
                <input className="input" type="url" value={form.coverUrl} onChange={(e) => setForm({ ...form, coverUrl: e.target.value })} />
              </div>
            </div>

            {save.error && <div className="form-error mt-4">{save.error.message}</div>}

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(false)} className="btn-secondary">Cancel</button>
              <button disabled={save.isPending} className="btn-primary">
                <Check size={14} /> {save.isPending ? "Saving…" : "Save company"}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="mt-4 two-column-main">
        <main className="space-y-4">
          <section className="section-card">
            <SectionHeader title="About" />
            <div className="p-4">
              <p className="whitespace-pre-wrap text-sm leading-7 subtle-text">{company.description || "This company has not added an about section yet."}</p>
              {company.website && (
                <a href={company.website} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-xs link-blue">
                  Visit website <ExternalLink size={12} />
                </a>
              )}
            </div>
          </section>

          {company.jobs?.length > 0 && (
            <section className="section-card">
              <SectionHeader title="Open jobs" description="Current opportunities from this company." />
              {company.jobs.map((job: any) => (
                <Link href={`/jobs/${job.id}`} key={job.id} className="list-row">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{job.title}</div>
                    <div className="mt-1 text-xs subtle-text">
                      {job.location} · {job.workplaceType.replaceAll("_", " ")} · {job.employmentType.replaceAll("_", " ")}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {(Array.isArray(job.skills) ? job.skills : []).slice(0, 4).map((skill: string) => (
                        <Badge key={skill}>{skill}</Badge>
                      ))}
                    </div>
                  </div>
                  <ExternalLink size={13} className="subtle-text" />
                </Link>
              ))}
            </section>
          )}

          <section className="section-card">
            <SectionHeader title="People" description="Proof members associated with this company." />
            {company.members.length ? company.members.map((membership: any) => (
              <Link href={`/profile/${membership.user.id}`} key={membership.user.id} className="list-row">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={membership.user.name} src={membership.user.avatarUrl} size="md" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{membership.user.name}</div>
                    <div className="mt-1 truncate text-xs subtle-text">{membership.user.currentTitle || membership.user.headline || "Proof member"}</div>
                  </div>
                </div>
                <Badge>{membership.role.replaceAll("_", " ")}</Badge>
              </Link>
            )) : <div className="p-5 text-xs subtle-text">No people are listed yet.</div>}
          </section>
        </main>

        <aside className="space-y-4">
          <section className="section-card p-4">
            <div className="flex items-center gap-2 text-xs font-semibold"><Building2 size={15} /> Company details</div>
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between gap-3"><span className="subtle-text">Industry</span><span className="text-right">{company.industry || "—"}</span></div>
              <div className="flex justify-between gap-3"><span className="subtle-text">Headquarters</span><span className="text-right">{company.headquarters || "—"}</span></div>
              <div className="flex justify-between gap-3"><span className="subtle-text">Size</span><span className="text-right">{company.companySize || "—"}</span></div>
              <div className="flex justify-between gap-3"><span className="subtle-text">Founded</span><span>{company.foundedYear || "—"}</span></div>
            </div>
          </section>

          <section className="section-card p-4">
            <div className="flex items-center gap-2 text-xs font-semibold"><Users size={15} /> Proof activity</div>
            <div className="mt-4 grid grid-cols-3 gap-4">
              <div><div className="text-xl font-semibold">{company._count.jobs}</div><div className="text-[10px] subtle-text">Jobs</div></div>
              <div><div className="text-xl font-semibold">{company._count.rooms}</div><div className="text-[10px] subtle-text">Sessions</div></div>
              <div><div className="text-xl font-semibold">{company._count.assessments}</div><div className="text-[10px] subtle-text">Assessments</div></div>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
