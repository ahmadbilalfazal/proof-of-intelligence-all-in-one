"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, Mail, ShieldCheck, X } from "lucide-react";
import { api } from "@/lib/api";
import { Badge, PageHeader, SectionHeader, Stat, Status } from "@/components/ui";

type Tab = "overview" | "users" | "verifications" | "emails" | "flags" | "audit";

export default function Admin() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("overview");
  const [notice, setNotice] = useState("");

  const { data: analytics } = useQuery({
    queryKey: ["admin-analytics"],
    queryFn: () => api.get<any>("/api/admin/analytics"),
  });
  const { data: users = [] } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => api.get<any[]>("/api/admin/users"),
  });
  const { data: verifications = [] } = useQuery({
    queryKey: ["admin-verifications"],
    queryFn: () => api.get<any[]>("/api/admin/verifications"),
  });
  const { data: flags = [] } = useQuery({
    queryKey: ["admin-flags"],
    queryFn: () => api.get<any[]>("/api/admin/feature-flags"),
  });
  const { data: audit = [] } = useQuery({
    queryKey: ["admin-audit"],
    queryFn: () => api.get<any[]>("/api/admin/audit-logs"),
    enabled: tab === "audit",
  });
  const { data: emails = [] } = useQuery({
    queryKey: ["admin-email-outbox"],
    queryFn: () => api.get<any[]>("/api/email/outbox"),
    enabled: tab === "emails",
  });

  const changeRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      api.patch(`/api/admin/users/${id}/role`, { role }),
    onSuccess: async () => {
      setNotice("User role updated.");
      await qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
  });

  const reviewVerification = useMutation({
    mutationFn: ({ id, approved }: { id: string; approved: boolean }) =>
      api.post(`/api/admin/verifications/${id}/review`, { approved, notes: "" }),
    onSuccess: async () => {
      setNotice("Verification request reviewed.");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-verifications"] }),
        qc.invalidateQueries({ queryKey: ["admin-analytics"] }),
        qc.invalidateQueries({ queryKey: ["admin-users"] }),
      ]);
    },
  });

  const toggleFlag = useMutation({
    mutationFn: ({ key, enabled, description }: { key: string; enabled: boolean; description: string }) =>
      api.put(`/api/admin/feature-flags/${encodeURIComponent(key)}`, { enabled, description }),
    onSuccess: async () => {
      setNotice("Feature flag updated.");
      await qc.invalidateQueries({ queryKey: ["admin-flags"] });
    },
  });

  const tabs: Array<[Tab, string]> = [
    ["overview", "Overview"],
    ["users", "Users"],
    ["verifications", `Verification${verifications.length ? ` (${verifications.length})` : ""}`],
    ["emails", "Email outbox"],
    ["flags", "Feature flags"],
    ["audit", "Audit log"],
  ];

  return (
    <>
      <PageHeader
        title="Admin"
        description="Platform operations, identity review, access control, feature flags, and audit history."
      />

      <div className="mb-4 flex gap-1 overflow-x-auto border-b" style={{ borderColor: "var(--line)" }}>
        {tabs.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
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
        <div className="mb-4 flex items-center justify-between rounded-md border bg-[var(--surface)] px-3 py-2 text-xs" style={{ borderColor: "var(--line)" }}>
          <span className="flex items-center gap-2"><Check size={14} style={{ color: "var(--success)" }} /> {notice}</span>
          <button type="button" onClick={() => setNotice("")}><X size={14} /></button>
        </div>
      )}

      {tab === "overview" && (
        <div className="space-y-4">
          <section className="section-card">
            <div className="grid grid-cols-2 gap-px bg-[var(--line)] md:grid-cols-3 xl:grid-cols-6">
              {[
                ["Users", analytics?.users ?? "—", "Accounts"],
                ["Rooms", analytics?.rooms ?? "—", "All time"],
                ["Reports", analytics?.reports ?? "—", "Generated"],
                ["Pending ID", analytics?.pendingVerifications ?? "—", "Review queue"],
                ["AI cost", analytics ? `$${Number(analytics.aiCostUsd).toFixed(2)}` : "—", "Recorded"],
                ["Revenue", analytics ? `$${Number(analytics.revenueUsd).toFixed(2)}` : "—", "Recorded"],
              ].map(([label, value, detail]) => (
                <div key={String(label)} className="bg-[var(--surface)] p-4">
                  <Stat label={String(label)} value={String(value)} detail={String(detail)} />
                </div>
              ))}
            </div>
          </section>

          <div className="two-column-main">
            <section className="section-card">
              <SectionHeader title="Recent users" action={<button onClick={() => setTab("users")} className="text-xs link-blue">Manage</button>} />
              {users.slice(0, 8).map((account: any) => (
                <div key={account.id} className="grid grid-cols-[1fr_auto] gap-3 border-b p-3 last:border-b-0" style={{ borderColor: "var(--line)" }}>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{account.name}</div>
                    <div className="mt-0.5 truncate text-[10px] subtle-text">{account.email}</div>
                  </div>
                  <Badge>{account.role}</Badge>
                </div>
              ))}
            </section>

            <section className="section-card">
              <SectionHeader title="Identity review" />
              <div className="p-4">
                <div className="text-3xl font-bold tracking-[-0.04em]">{verifications.length}</div>
                <div className="mt-1 text-xs subtle-text">pending verification requests</div>
                <button onClick={() => setTab("verifications")} className="mt-4 text-xs link-blue">Open review queue</button>
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === "users" && (
        <section className="section-card overflow-x-auto">
          <div className="grid min-w-[760px] grid-cols-[1fr_1.25fr_150px_90px_100px] gap-4 border-b px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.06em] subtle-text" style={{ borderColor: "var(--line)" }}>
            <span>Name</span><span>Email</span><span>Role</span><span className="text-right">Score</span><span>Identity</span>
          </div>
          {users.map((account: any) => (
            <div key={account.id} className="grid min-w-[760px] grid-cols-[1fr_1.25fr_150px_90px_100px] items-center gap-4 border-b px-4 py-3 last:border-b-0" style={{ borderColor: "var(--line)" }}>
              <span className="truncate text-xs font-semibold">{account.name}</span>
              <span className="truncate text-xs subtle-text">{account.email}</span>
              <select
                className="input !min-h-8 !py-1 text-xs"
                value={account.role}
                onChange={(event) => changeRole.mutate({ id: account.id, role: event.target.value })}
              >
                {["USER", "MODERATOR", "ADMIN"].map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
              <span className="text-right text-xs font-semibold">{Number(account.globalScore).toFixed(1)}</span>
              <span>
                {account.identityVerifiedAt ? (
                  <Status tone="success"><ShieldCheck size={10} /> Verified</Status>
                ) : (
                  <Status>Unverified</Status>
                )}
              </span>
            </div>
          ))}
        </section>
      )}

      {tab === "verifications" && (
        <section className="section-card">
          <SectionHeader title="Pending verification" description="Approve or reject identity evidence submitted by members." />
          {verifications.length ? verifications.map((item: any) => (
            <div key={item.id} className="flex flex-col gap-3 border-b p-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: "var(--line)" }}>
              <div>
                <div className="text-sm font-semibold">{item.user.name}</div>
                <div className="mt-1 text-xs subtle-text">{item.user.email}</div>
                <div className="mt-1 text-[10px] subtle-text">Submitted {new Date(item.createdAt).toLocaleString()}</div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => reviewVerification.mutate({ id: item.id, approved: false })}
                  className="btn-secondary !min-h-9"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => reviewVerification.mutate({ id: item.id, approved: true })}
                  className="btn-primary !min-h-9"
                >
                  Approve
                </button>
              </div>
            </div>
          )) : <div className="p-8 text-center text-xs subtle-text">No verification requests are waiting.</div>}
        </section>
      )}

      {tab === "emails" && (
        <section className="section-card">
          <SectionHeader
            title="Email outbox"
            description="Local development captures outbound messages here. Production delivery can use the configured email provider."
          />
          {emails.length ? emails.map((delivery: any) => {
            const link = String(delivery.text || "").match(/https?:\/\/\S+/)?.[0]?.replace(/[),.;]+$/, "");
            return (
              <div key={delivery.id} className="border-b p-4 last:border-b-0" style={{ borderColor: "var(--line)" }}>
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Mail size={14} className="subtle-text" />
                      <div className="truncate text-sm font-semibold">{delivery.subject}</div>
                    </div>
                    <div className="mt-1 text-xs subtle-text">To {delivery.to}</div>
                    <div className="mt-2 whitespace-pre-wrap text-xs leading-5 subtle-text">{delivery.text}</div>
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                    <Status tone={delivery.status === "SENT" ? "success" : delivery.status === "FAILED" ? "danger" : "neutral"}>
                      {delivery.status}
                    </Status>
                    <div className="text-[10px] subtle-text">{new Date(delivery.createdAt).toLocaleString()}</div>
                    {link && (
                      <a href={link} target="_blank" rel="noreferrer" className="btn-secondary !min-h-8 !text-[11px]">
                        Open link <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          }) : (
            <div className="p-8 text-center text-xs subtle-text">No outbound emails have been captured yet.</div>
          )}
        </section>
      )}

      {tab === "flags" && (
        <section className="section-card">
          <SectionHeader title="Feature flags" description="Control staged features without changing account roles." />
          {flags.length ? flags.map((flag: any) => (
            <div key={flag.key} className="flex items-center justify-between gap-4 border-b p-4 last:border-b-0" style={{ borderColor: "var(--line)" }}>
              <div className="min-w-0">
                <div className="text-xs font-semibold">{flag.key}</div>
                <div className="mt-1 text-[11px] subtle-text">{flag.description}</div>
              </div>
              <button
                type="button"
                onClick={() => toggleFlag.mutate({ key: flag.key, enabled: !flag.enabled, description: flag.description })}
                className="relative h-6 w-11 shrink-0 rounded-full transition"
                style={{ background: flag.enabled ? "var(--brand)" : "var(--surface-3)" }}
                aria-label={`Toggle ${flag.key}`}
              >
                <span
                  className="absolute top-1 h-4 w-4 rounded-full bg-white transition"
                  style={{ left: flag.enabled ? "23px" : "4px" }}
                />
              </button>
            </div>
          )) : <div className="p-8 text-center text-xs subtle-text">No feature flags are configured.</div>}
        </section>
      )}

      {tab === "audit" && (
        <section className="section-card overflow-x-auto">
          <div className="grid min-w-[800px] grid-cols-[170px_150px_1fr_180px] gap-4 border-b px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.06em] subtle-text" style={{ borderColor: "var(--line)" }}>
            <span>Time</span><span>Actor</span><span>Action</span><span>Target</span>
          </div>
          {audit.map((entry: any) => (
            <div key={entry.id} className="grid min-w-[800px] grid-cols-[170px_150px_1fr_180px] gap-4 border-b px-4 py-3 text-xs last:border-b-0" style={{ borderColor: "var(--line)" }}>
              <span className="subtle-text">{new Date(entry.createdAt).toLocaleString()}</span>
              <span className="truncate">{entry.actor?.name || "System"}</span>
              <span className="font-medium">{entry.action}</span>
              <span className="truncate subtle-text">{entry.entityType} · {entry.entityId}</span>
            </div>
          ))}
          {!audit.length && <div className="p-8 text-center text-xs subtle-text">No audit entries found.</div>}
        </section>
      )}
    </>
  );
}
