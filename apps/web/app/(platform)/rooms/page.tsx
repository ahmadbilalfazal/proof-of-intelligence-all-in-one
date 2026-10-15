"use client";

import Link from "next/link";
import { FormEvent, Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Mail, Plus, Users, X } from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Empty, PageHeader, Status } from "@/components/ui";
import {
  SESSION_PRESETS,
  SESSION_TOOL_LABELS,
  presetByValue,
  type SessionTool,
} from "@/lib/session-workspaces";

function SessionsContent() {
  const params = useSearchParams();
  const qc = useQueryClient();
  const { data: me } = useQuery({
    queryKey: ["me", "session-access"],
    queryFn: () => api.get<any>("/api/users/me"),
  });
  const { data: companyWorkspaces = [] } = useQuery({
    queryKey: ["company-workspace", "sessions"],
    queryFn: () => api.get<any[]>("/api/company/workspace"),
  });
  const hiringCompanies = companyWorkspaces.filter((company: any) => company.canHire);
  const canCreate = Boolean(me?.canHire);
  const [open, setOpen] = useState(Boolean(params.get("challenge")));
  const [inviteText, setInviteText] = useState("");
  const initialPreset = presetByValue("GENERAL");
  const [form, setForm] = useState({
    title: "",
    description: "",
    type: "INVITE_ONLY",
    industry: initialPreset.industry,
    workspacePreset: initialPreset.value,
    enabledTools: initialPreset.tools as SessionTool[],
    capacity: 6,
    allowSpectators: false,
    challengeId: params.get("challenge") ?? "",
    companyId: "",
    scheduledFor: "",
  });

  const { data: sessions = [] } = useQuery({
    queryKey: ["sessions"],
    queryFn: () => api.get<any[]>("/api/rooms"),
  });

  const invitedEmails = useMemo(
    () =>
      [...new Set(inviteText.split(/[\n,;]+/).map((value) => value.trim().toLowerCase()).filter(Boolean))],
    [inviteText],
  );

  const create = useMutation({
    mutationFn: () =>
      api.post<any>("/api/rooms", {
        ...form,
        capacity: Math.max(form.capacity, invitedEmails.length + 1),
        invitedEmails,
        challengeId: form.challengeId || undefined,
        companyId: form.companyId || undefined,
        scheduledFor: form.scheduledFor ? new Date(form.scheduledFor).toISOString() : null,
      }),
    onSuccess: async (session) => {
      await qc.invalidateQueries({ queryKey: ["sessions"] });
      location.href = `/rooms/${session.id}`;
    },
  });

  function choosePreset(value: string) {
    const preset = presetByValue(value);
    setForm((current) => ({
      ...current,
      workspacePreset: preset.value,
      industry: preset.industry,
      enabledTools: preset.tools,
    }));
  }

  function toggleTool(tool: SessionTool) {
    setForm((current) => {
      const exists = current.enabledTools.includes(tool);
      const next = exists
        ? current.enabledTools.filter((item) => item !== tool)
        : [...current.enabledTools, tool];
      return { ...current, workspacePreset: "CUSTOM", enabledTools: next };
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!canCreate || invitedEmails.length === 0 || form.enabledTools.length === 0) return;
    create.mutate();
  }

  return (
    <>
      <PageHeader
        title="Proof Sessions"
        description={
          canCreate
            ? "Private, invitation-only work and interview sessions. Nothing here is publicly discoverable."
            : "Sessions appear here only when you have been invited or previously participated."
        }
        action={
          canCreate ? (
            <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
              <Plus size={15} /> New session
            </button>
          ) : undefined
        }
      />

      {open && canCreate && (
        <section className="section-card mb-4">
          <div className="section-card-header">
            <div>
              <h2>Create a private session</h2>
              <p>Choose the work context first; Proof configures the workspace around it.</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="btn-quiet !min-h-8 !px-2">
              <X size={15} />
            </button>
          </div>

          <form onSubmit={submit} className="p-4">
            <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
              <div className="space-y-4">
                <div>
                  <label className="label">Session purpose</label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {SESSION_PRESETS.map((preset) => {
                      const active = form.workspacePreset === preset.value;
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          onClick={() => choosePreset(preset.value)}
                          className="rounded-md border p-3 text-left"
                          style={{
                            borderColor: active ? "var(--brand)" : "var(--line)",
                            background: active ? "var(--brand-soft)" : "var(--surface)",
                          }}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-xs font-semibold">{preset.label}</span>
                            {active && <Check size={14} style={{ color: "var(--brand)" }} />}
                          </div>
                          <p className="mt-1.5 text-[11px] leading-5 subtle-text">{preset.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label">Title</label>
                    <input
                      className="input"
                      required
                      minLength={3}
                      value={form.title}
                      onChange={(event) => setForm({ ...form, title: event.target.value })}
                      placeholder="People Partner interview — Maya Chen"
                    />
                  </div>
                  <div>
                    <label className="label">Industry / function</label>
                    <input
                      className="input"
                      required
                      value={form.industry}
                      onChange={(event) => setForm({ ...form, industry: event.target.value })}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label">Schedule <span className="label-optional">optional</span></label>
                    <input
                      type="datetime-local"
                      className="input"
                      value={form.scheduledFor}
                      onChange={(event) => setForm({ ...form, scheduledFor: event.target.value })}
                    />
                    <p className="mt-1 text-[10px] subtle-text">Included in each participant’s invitation email.</p>
                  </div>
                </div>

                <div>
                  <label className="label">Brief</label>
                  <textarea
                    className="input min-h-28 resize-y"
                    value={form.description}
                    onChange={(event) => setForm({ ...form, description: event.target.value })}
                    placeholder="What is this session evaluating or working through?"
                  />
                </div>

                <div>
                  <label className="label">Invite people</label>
                  <textarea
                    className="input min-h-24 resize-y"
                    required
                    value={inviteText}
                    onChange={(event) => setInviteText(event.target.value)}
                    placeholder={"maya@poi.demo\nidris@poi.demo"}
                  />
                  <p className="mt-1.5 text-[10px] subtle-text">
                    One email per line, or separate with commas. Invitees receive email and can create a Proof profile if needed.
                  </p>
                  {invitedEmails.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {invitedEmails.map((email) => <Badge key={email}><Mail size={10} /> {email}</Badge>)}
                    </div>
                  )}
                </div>
              </div>

              <aside className="space-y-4">
                <section className="rounded-md border p-4" style={{ borderColor: "var(--line)" }}>
                  <div className="text-xs font-semibold">Workspace tools</div>
                  <p className="mt-1 text-[10px] leading-4 subtle-text">
                    Only selected tools appear inside this session.
                  </p>
                  <div className="mt-3 space-y-2">
                    {(Object.keys(SESSION_TOOL_LABELS) as SessionTool[]).map((tool) => {
                      const checked = form.enabledTools.includes(tool);
                      return (
                        <label key={tool} className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleTool(tool)}
                          />
                          <span>{SESSION_TOOL_LABELS[tool]}</span>
                        </label>
                      );
                    })}
                  </div>
                </section>

                <section className="rounded-md border p-4" style={{ borderColor: "var(--line)" }}>
                  <div className="text-xs font-semibold">Session owner</div>
                  <p className="mt-1 text-[10px] leading-4 subtle-text">
                    Company hiring access determines who can create and manage this session.
                  </p>
                  <select
                    className="input mt-3 !min-h-9 !py-1.5 text-xs"
                    value={form.companyId}
                    onChange={(event) => setForm({ ...form, companyId: event.target.value })}
                  >
                    <option value="">{["MODERATOR", "ADMIN"].includes(me?.role) ? "Independent / challenge session" : "Choose company"}</option>
                    {hiringCompanies.map((company: any) => (
                      <option key={company.id} value={company.id}>{company.name}</option>
                    ))}
                  </select>
                </section>

                <section className="rounded-md border p-4" style={{ borderColor: "var(--line)" }}>
                  <div className="text-xs font-semibold">Session access</div>
                  <div className="mt-3 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="subtle-text">Visibility</span>
                      <strong>Invite only</strong>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="subtle-text">Capacity</span>
                      <input
                        className="input !min-h-8 w-20 !py-1 text-right"
                        type="number"
                        min={2}
                        max={200}
                        value={form.capacity}
                        onChange={(event) => setForm({ ...form, capacity: Number(event.target.value) })}
                      />
                    </div>
                    <label className="flex items-center justify-between gap-3">
                      <span className="subtle-text">Allow invited spectators</span>
                      <input
                        type="checkbox"
                        checked={form.allowSpectators}
                        onChange={(event) => setForm({ ...form, allowSpectators: event.target.checked })}
                      />
                    </label>
                  </div>
                </section>

                {create.error && <div className="form-error">{create.error.message}</div>}

                <button
                  disabled={
                    create.isPending ||
                    invitedEmails.length === 0 ||
                    form.enabledTools.length === 0 ||
                    (!form.companyId && !["MODERATOR", "ADMIN"].includes(me?.role))
                  }
                  className="btn-primary w-full"
                >
                  {create.isPending ? "Creating…" : "Create & invite"}
                </button>
              </aside>
            </div>
          </form>
        </section>
      )}

      {sessions.length ? (
        <section className="section-card">
          <div className="hidden grid-cols-[1fr_180px_120px_100px] gap-4 border-b px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.06em] subtle-text md:grid" style={{ borderColor: "var(--line)" }}>
            <span>Session</span><span>Context</span><span>Status</span><span className="text-right">People</span>
          </div>

          {sessions.map((session: any) => (
            <Link
              href={`/rooms/${session.id}`}
              key={session.id}
              className="grid gap-4 border-b p-4 last:border-b-0 hover:bg-[var(--surface-2)] md:grid-cols-[1fr_180px_120px_100px] md:items-center"
              style={{ borderColor: "var(--line)" }}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-sm font-semibold">{session.title}</h2>
                  {session.viewer?.invited && <Status tone="warning">Invitation</Status>}
                </div>
                <p className="mt-1 line-clamp-1 text-xs subtle-text">{session.description || "Private Proof Session"}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {(session.enabledTools ?? []).map((tool: string) => (
                    <Badge key={tool}>{SESSION_TOOL_LABELS[tool as SessionTool] ?? tool}</Badge>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium">{session.industry}</div>
                <div className="mt-1 text-[10px] subtle-text">{String(session.workspacePreset).replaceAll("_", " ")}</div>
              </div>

              <Status tone={session.status === "LIVE" ? "live" : session.status === "COMPLETED" ? "success" : "neutral"}>
                {session.status}
              </Status>

              <div className="flex items-center justify-end gap-2 text-xs subtle-text">
                <Avatar name={session.host.name} src={session.host.avatarUrl} size="xs" />
                <Users size={13} />
                {session._count.participants}/{session.capacity}
              </div>
            </Link>
          ))}
        </section>
      ) : (
        <Empty
          title={canCreate ? "No private sessions yet" : "No session invitations"}
          description={
            canCreate
              ? "Create a session when you have a specific person or group to invite."
              : "When a recruiter, company, or challenge organizer invites you, the session will appear here and in your notifications."
          }
          action={canCreate ? <button className="btn-secondary" onClick={() => setOpen(true)}>Create session</button> : undefined}
        />
      )}
    </>
  );
}

export default function SessionsPage() {
  return (
    <Suspense fallback={<div className="text-sm subtle-text">Loading sessions…</div>}>
      <SessionsContent />
    </Suspense>
  );
}
