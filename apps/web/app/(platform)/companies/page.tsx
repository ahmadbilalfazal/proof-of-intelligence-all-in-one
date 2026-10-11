"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CheckCircle2, Plus, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Empty, PageHeader } from "@/components/ui";

function CompaniesContent() {
  const params = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [industry, setIndustry] = useState("");
  const [open, setOpen] = useState(params.get("setup") === "1");
  const [form, setForm] = useState({
    name: "",
    tagline: "",
    description: "",
    logoUrl: "",
    website: "",
    industry: "",
    headquarters: "",
    companySize: "",
    foundedYear: "",
  });

  const { data: companies = [] } = useQuery({
    queryKey: ["companies", q, industry],
    queryFn: () =>
      api.get<any[]>(
        `/api/company?q=${encodeURIComponent(q)}&industry=${encodeURIComponent(industry)}`,
      ),
  });

  const create = useMutation({
    mutationFn: () =>
      api.post<any>("/api/company/companies", {
        name: form.name,
        tagline: form.tagline || null,
        description: form.description || null,
        logoUrl: form.logoUrl || null,
        website: form.website || null,
        industry: form.industry || null,
        headquarters: form.headquarters || null,
        companySize: form.companySize || null,
        foundedYear: form.foundedYear ? Number(form.foundedYear) : null,
      }),
    onSuccess: async (company) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["companies"] }),
        qc.invalidateQueries({ queryKey: ["company-workspace"] }),
        qc.invalidateQueries({ queryKey: ["me"] }),
      ]);
      router.push(`/companies/${company.slug}`);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <>
      <PageHeader
        title="Companies"
        description="Explore organizations on Proof or create the professional profile for your own company."
        action={
          <button type="button" onClick={() => setOpen(true)} className="btn-primary">
            <Plus size={15} /> Create company
          </button>
        }
      />

      {open && (
        <section className="section-card mb-4">
          <div className="section-card-header">
            <div>
              <h2>Create a company profile</h2>
              <p>You remain a personal Proof member. This creates a separate organization you can manage.</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="btn-quiet !min-h-8 !px-2">
              <X size={15} />
            </button>
          </div>
          <form onSubmit={submit} className="p-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="label">Company name</label>
                <input className="input" required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Atlas Labs" />
              </div>
              <div>
                <label className="label">Industry</label>
                <input className="input" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} placeholder="Software & Technology" />
              </div>
              <div className="md:col-span-2">
                <label className="label">Tagline</label>
                <input className="input" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} placeholder="Infrastructure for teams building at global scale" />
              </div>
              <div className="md:col-span-2">
                <label className="label">About</label>
                <textarea className="input min-h-28 resize-y" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What does the company do?" />
              </div>
              <div>
                <label className="label">Headquarters</label>
                <input className="input" value={form.headquarters} onChange={(e) => setForm({ ...form, headquarters: e.target.value })} placeholder="San Francisco, United States" />
              </div>
              <div>
                <label className="label">Company size</label>
                <select className="input" value={form.companySize} onChange={(e) => setForm({ ...form, companySize: e.target.value })}>
                  <option value="">Choose size</option>
                  {["1–10", "11–50", "51–200", "201–500", "501–1,000", "1,001–5,000", "5,001–10,000", "10,000+"].map((size) => <option key={size}>{size}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Website</label>
                <input className="input" type="url" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://…" />
              </div>
              <div>
                <label className="label">Founded</label>
                <input className="input" type="number" min={1800} max={2100} value={form.foundedYear} onChange={(e) => setForm({ ...form, foundedYear: e.target.value })} placeholder="2026" />
              </div>
              <div className="md:col-span-2">
                <label className="label">Logo URL <span className="label-optional">optional</span></label>
                <input className="input" type="url" value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://…" />
              </div>
            </div>
            {create.error && <div className="form-error mt-4">{create.error.message}</div>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
              <button disabled={create.isPending} className="btn-primary">{create.isPending ? "Creating…" : "Create company profile"}</button>
            </div>
          </form>
        </section>
      )}

      <section className="section-card mb-4 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_260px]">
          <label className="flex min-h-10 items-center gap-2 rounded-md border px-3" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
            <Search size={15} className="subtle-text" />
            <input className="min-w-0 flex-1 border-0 bg-transparent text-sm outline-none" placeholder="Search companies" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <input className="input" placeholder="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
        </div>
      </section>

      {companies.length ? (
        <section className="section-card">
          {companies.map((company: any) => (
            <Link
              key={company.id}
              href={`/companies/${company.slug}`}
              className="grid gap-4 border-b p-4 last:border-b-0 hover:bg-[var(--surface-2)] md:grid-cols-[1fr_220px_120px] md:items-center"
              style={{ borderColor: "var(--line)" }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={company.name} src={company.logoUrl} size="md" className="!rounded-md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{company.name}</span>
                    {company.verifiedAt && <CheckCircle2 size={13} style={{ color: "var(--success)" }} />}
                  </div>
                  <div className="mt-1 truncate text-xs subtle-text">{company.tagline || "Company on Proof"}</div>
                </div>
              </div>
              <div className="text-xs">
                <div>{company.industry || "Industry not listed"}</div>
                <div className="mt-1 text-[10px] subtle-text">{company.headquarters || "Location not listed"}</div>
              </div>
              <div className="text-right text-xs subtle-text">{company._count.members} people</div>
            </Link>
          ))}
        </section>
      ) : (
        <Empty title="No companies found" description="Try another search, or create the company profile if you represent it." />
      )}
    </>
  );
}

export default function CompaniesPage() {
  return (
    <Suspense fallback={<div className="text-sm subtle-text">Loading companies…</div>}>
      <CompaniesContent />
    </Suspense>
  );
}
