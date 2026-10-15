"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  Building2,
  ExternalLink,
  Github,
  Globe,
  Linkedin,
  GraduationCap,
  MessageSquare,
  Pencil,
  ShieldCheck,
  Star,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Metric, SectionHeader } from "@/components/ui";
import { useAuth } from "@/components/auth-provider";
import { ProfileBuilder } from "@/components/profile-builder";

type EditProfile = {
  name: string;
  headline: string;
  biography: string;
  location: string;
  country: string;
  industry: string;
  currentTitle: string;
  currentCompany: string;
  isStudent: boolean;
  openToWork: boolean;
  university: string;
  website: string;
  githubUrl: string;
  linkedinUrl: string;
};

export default function Profile() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { user: currentUser, refresh } = useAuth();
  const [openingConversation, setOpeningConversation] = useState(false);
  const [messageError, setMessageError] = useState("");
  const [editing, setEditing] = useState<EditProfile | null>(null);
  const [editError, setEditError] = useState("");

  const { data: user } = useQuery({
    queryKey: ["profile", id, currentUser?.id],
    queryFn: () =>
      currentUser?.id === id
        ? api.get<any>("/api/users/me")
        : api.get<any>(`/api/users/${id}`),
  });

  const { data: relationship } = useQuery({
    queryKey: ["relationship", id],
    queryFn: () => api.get<{ following: boolean }>(`/api/users/${id}/relationship`),
    enabled: Boolean(currentUser && currentUser.id !== id),
  });

  const follow = useMutation({
    mutationFn: () =>
      relationship?.following
        ? api.delete(`/api/users/${id}/follow`)
        : api.post(`/api/users/${id}/follow`),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["relationship", id] }),
        qc.invalidateQueries({ queryKey: ["profile", id] }),
      ]);
    },
  });

  const saveProfile = useMutation({
    mutationFn: (value: EditProfile) =>
      api.patch("/api/users/me", {
        name: value.name,
        headline: value.headline || null,
        biography: value.biography || null,
        location: value.location || null,
        country: value.country || null,
        industry: value.industry || null,
        currentTitle: value.currentTitle || null,
        currentCompany: value.currentCompany || null,
        isStudent: value.isStudent,
        openToWork: value.openToWork,
        university: value.university || null,
        website: value.website || null,
        githubUrl: value.githubUrl || null,
        linkedinUrl: value.linkedinUrl || null,
      }),
    onSuccess: async () => {
      setEditing(null);
      setEditError("");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["profile", id] }),
        qc.invalidateQueries({ queryKey: ["me"] }),
        refresh(),
      ]);
    },
    onError: (error) => setEditError(error instanceof Error ? error.message : "Profile could not be saved"),
  });

  async function messageMember() {
    if (!currentUser || currentUser.id === id || openingConversation) return;
    setOpeningConversation(true);
    setMessageError("");
    try {
      const conversation = await api.post<{ id: string }>("/api/social/conversations", { participantId: id });
      router.push(`/messages?conversation=${conversation.id}`);
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : "Could not open a conversation");
      setOpeningConversation(false);
    }
  }

  function beginEdit() {
    if (!user) return;
    setEditing({
      name: user.name ?? "",
      headline: user.headline ?? "",
      biography: user.biography ?? "",
      location: user.location ?? "",
      country: user.country ?? "",
      industry: user.industry ?? "",
      currentTitle: user.currentTitle ?? "",
      currentCompany: user.currentCompany ?? "",
      isStudent: Boolean(user.isStudent),
      openToWork: Boolean(user.openToWork),
      university: user.university ?? "",
      website: user.website ?? "",
      githubUrl: user.githubUrl ?? "",
      linkedinUrl: user.linkedinUrl ?? "",
    });
  }

  function submitEdit(event: FormEvent) {
    event.preventDefault();
    if (editing) saveProfile.mutate(editing);
  }

  if (!user) return <div className="text-sm subtle-text">Loading profile…</div>;

  const ownProfile = currentUser?.id === id;
  const latest = user.metricSnapshots?.[0];

  return (
    <>
      <section className="section-card">
        <div className="h-28 bg-[#dbe3eb]" />
        <div className="px-5 pb-5 sm:px-7">
          <div className="-mt-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex min-w-0 items-end gap-4">
              <div className="rounded-full border-4 border-[var(--surface)] bg-[var(--surface)]">
                <Avatar name={user.name} src={user.avatarUrl} size="xl" />
              </div>
              <div className="min-w-0 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-[-0.035em]">{user.name}</h1>
                  {user.identityVerifiedAt && <Badge><ShieldCheck size={11} /> Verified</Badge>}
                </div>
                <p className="mt-1 text-sm subtle-text">{user.headline || "Proof member"}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {ownProfile ? (
                <button type="button" onClick={beginEdit} className="btn-secondary">
                  <Pencil size={14} /> Edit profile
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => follow.mutate()}
                    disabled={follow.isPending}
                    className={relationship?.following ? "btn-secondary" : "btn-primary"}
                  >
                    {relationship?.following ? <UserMinus size={14} /> : <UserPlus size={14} />}
                    {relationship?.following ? "Following" : "Follow"}
                  </button>
                  <button
                    type="button"
                    onClick={messageMember}
                    disabled={openingConversation}
                    className="btn-secondary"
                  >
                    <MessageSquare size={14} />
                    {openingConversation ? "Opening…" : "Message"}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs subtle-text">
            {(user.location || user.country) && <span>{user.location || user.country}</span>}
            {user.currentTitle && <span>{user.currentTitle}</span>}
            {user.currentCompany && <span>{user.currentCompany}</span>}
            {user.industry && <span>{user.industry}</span>}
            {user.university && <span>{user.university}</span>}
            {user.openToWork && <Badge>Open to opportunities</Badge>}
            <span>{user._count.followers} followers</span>
            <span>{user._count.following} following</span>
          </div>
          {messageError && <div className="form-error mt-4">{messageError}</div>}
        </div>
      </section>

      {editing && (
        <section className="section-card mt-4">
          <div className="section-card-header">
            <div>
              <h2>Edit profile</h2>
              <p>Update the public information people see on Proof.</p>
            </div>
            <button type="button" className="btn-quiet !min-h-8 !px-2" onClick={() => setEditing(null)}>
              <X size={15} />
            </button>
          </div>
          <form onSubmit={submitEdit} className="p-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="label">Name</label>
                <input className="input" required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </div>
              <div>
                <label className="label">Headline</label>
                <input className="input" value={editing.headline} onChange={(e) => setEditing({ ...editing, headline: e.target.value })} />
              </div>
              <div>
                <label className="label">Location</label>
                <input className="input" value={editing.location} onChange={(e) => setEditing({ ...editing, location: e.target.value })} />
              </div>
              <div>
                <label className="label">Country</label>
                <input className="input" value={editing.country} onChange={(e) => setEditing({ ...editing, country: e.target.value })} />
              </div>
              <div>
                <label className="label">Industry</label>
                <input className="input" value={editing.industry} onChange={(e) => setEditing({ ...editing, industry: e.target.value })} />
              </div>
              <div>
                <label className="label">Current title</label>
                <input className="input" value={editing.currentTitle} onChange={(e) => setEditing({ ...editing, currentTitle: e.target.value })} />
              </div>
              <div>
                <label className="label">Current company</label>
                <input className="input" value={editing.currentCompany} onChange={(e) => setEditing({ ...editing, currentCompany: e.target.value })} />
              </div>
              <div>
                <label className="label">University</label>
                <input className="input" value={editing.university} onChange={(e) => setEditing({ ...editing, university: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 text-xs subtle-text">
                <input type="checkbox" checked={editing.isStudent} onChange={(e) => setEditing({ ...editing, isStudent: e.target.checked })} />
                I am currently a student
              </label>
              <label className="flex items-center gap-2 text-xs subtle-text">
                <input type="checkbox" checked={editing.openToWork} onChange={(e) => setEditing({ ...editing, openToWork: e.target.checked })} />
                Open to opportunities
              </label>
              <div className="md:col-span-2">
                <label className="label">About</label>
                <textarea className="input min-h-28 resize-y" value={editing.biography} onChange={(e) => setEditing({ ...editing, biography: e.target.value })} />
              </div>
              <div>
                <label className="label">Website</label>
                <input className="input" value={editing.website} onChange={(e) => setEditing({ ...editing, website: e.target.value })} placeholder="https://" />
              </div>
              <div>
                <label className="label">GitHub</label>
                <input className="input" value={editing.githubUrl} onChange={(e) => setEditing({ ...editing, githubUrl: e.target.value })} placeholder="https://github.com/…" />
              </div>
              <div>
                <label className="label">LinkedIn</label>
                <input className="input" value={editing.linkedinUrl} onChange={(e) => setEditing({ ...editing, linkedinUrl: e.target.value })} placeholder="https://linkedin.com/in/…" />
              </div>
            </div>
            {editError && <div className="form-error mt-4">{editError}</div>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button disabled={saveProfile.isPending} className="btn-primary">
                <Check size={14} /> {saveProfile.isPending ? "Saving…" : "Save profile"}
              </button>
            </div>
          </form>
        </section>
      )}

      {ownProfile && <ProfileBuilder profile={user} />}

      <div className="mt-4 two-column-main">
        <main className="space-y-4">
          <section className="section-card">
            <SectionHeader title="About" />
            <div className="p-4">
              <p className="whitespace-pre-wrap text-sm leading-7 subtle-text">
                {user.biography || "This member has not added an about section yet."}
              </p>
              <div className="mt-4 flex gap-4 subtle-text">
                {user.website && <a href={user.website} target="_blank" rel="noreferrer" aria-label="Website"><Globe size={17} /></a>}
                {user.githubUrl && <a href={user.githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub"><Github size={17} /></a>}
                {user.linkedinUrl && <a href={user.linkedinUrl} target="_blank" rel="noreferrer" aria-label="LinkedIn"><Linkedin size={17} /></a>}
              </div>
            </div>
          </section>

          {user.featuredItems?.length > 0 && (
            <section className="section-card">
              <SectionHeader title="Featured" description="Work and evidence this person wants you to see first." />
              <div className="grid gap-3 p-4 sm:grid-cols-2">
                {user.featuredItems.map((item: any) => (
                  <a
                    key={item.id}
                    href={item.url || (item.type === "PROOF" && item.referenceId ? `/rooms/${item.referenceId}` : "#")}
                    target={item.url ? "_blank" : undefined}
                    rel={item.url ? "noreferrer" : undefined}
                    className="rounded-md border p-4 transition hover:bg-[var(--surface-2)]"
                    style={{ borderColor: "var(--line)" }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge><Star size={10} /> {item.type}</Badge>
                      {(item.url || item.referenceId) && <ExternalLink size={13} className="subtle-text" />}
                    </div>
                    <div className="mt-3 text-sm font-semibold">{item.title}</div>
                    {item.description && <p className="mt-1.5 text-xs leading-5 subtle-text">{item.description}</p>}
                  </a>
                ))}
              </div>
            </section>
          )}

          {user.companiesManaged?.length > 0 && (
            <section className="section-card">
              <SectionHeader title="Companies" description="Organizations this person is associated with on Proof." />
              {user.companiesManaged.map((membership: any) => (
                <Link
                  href={`/companies/${membership.company.slug}`}
                  key={membership.company.id}
                  className="list-row"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={membership.company.name} src={membership.company.logoUrl} size="sm" className="!rounded-md" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{membership.company.name}</div>
                      <div className="mt-1 text-xs subtle-text">{membership.company.tagline || membership.company.industry || "Company on Proof"}</div>
                    </div>
                  </div>
                  <Badge><Building2 size={10} /> {membership.role.replaceAll("_", " ")}</Badge>
                </Link>
              ))}
            </section>
          )}

          {user.experiences?.length > 0 && (
            <section className="section-card">
              <SectionHeader title="Experience" />
              {user.experiences.map((item: any) => (
                <div key={item.id} className="border-b p-4 last:border-b-0" style={{ borderColor: "var(--line)" }}>
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-md border" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
                      <BriefcaseBusiness size={14} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold">{item.title}</div>
                      <div className="mt-1 text-xs">{item.company}</div>
                      <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-[10px] subtle-text">
                        <span>{new Date(item.startDate).toLocaleDateString(undefined, { month: "short", year: "numeric" })} – {item.current ? "Present" : item.endDate ? new Date(item.endDate).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : "Present"}</span>
                        {item.employmentType && <span>· {item.employmentType}</span>}
                        {item.location && <span>· {item.location}</span>}
                      </div>
                      {item.description && <p className="mt-2 text-xs leading-5 subtle-text">{item.description}</p>}
                    </div>
                  </div>
                </div>
              ))}
            </section>
          )}

          {user.educations?.length > 0 && (
            <section className="section-card">
              <SectionHeader title="Education" />
              {user.educations.map((item: any) => (
                <div key={item.id} className="border-b p-4 last:border-b-0" style={{ borderColor: "var(--line)" }}>
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-md border" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
                      <GraduationCap size={14} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold">{item.institution}</div>
                      <div className="mt-1 text-xs subtle-text">{[item.degree, item.field].filter(Boolean).join(" · ")}</div>
                      <div className="mt-1 flex flex-wrap gap-x-2 text-[10px] subtle-text">
                        <span>{new Date(item.startDate).getFullYear()} – {item.endDate ? new Date(item.endDate).getFullYear() : "Present"}</span>
                        {item.grade && <span>· {item.grade}</span>}
                      </div>
                      {item.activities && <div className="mt-2 text-xs subtle-text">{item.activities}</div>}
                      {item.description && <p className="mt-2 text-xs leading-5 subtle-text">{item.description}</p>}
                    </div>
                  </div>
                </div>
              ))}
            </section>
          )}

          {user.projects?.length > 0 && (
            <section className="section-card">
              <SectionHeader title="Projects & portfolio" description="Work this person can show, not just describe." />
              {user.projects.map((project: any) => (
                <div key={project.id} className="border-b p-4 last:border-b-0" style={{ borderColor: "var(--line)" }}>
                  <div className="text-sm font-semibold">{project.name}</div>
                  {project.subtitle && <div className="mt-1 text-xs subtle-text">{project.subtitle}</div>}
                  {(project.startDate || project.endDate) && (
                    <div className="mt-1 flex items-center gap-1 text-[10px] subtle-text">
                      <CalendarDays size={11} />
                      {project.startDate ? new Date(project.startDate).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : ""}
                      {project.startDate && project.endDate ? " – " : ""}
                      {project.endDate ? new Date(project.endDate).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : ""}
                    </div>
                  )}
                  {project.description && <p className="mt-2 text-xs leading-5 subtle-text">{project.description}</p>}
                  <div className="mt-3 flex gap-3">
                    {project.url && <a className="inline-flex items-center gap-1 text-xs link-blue" href={project.url} target="_blank" rel="noreferrer">View project <ExternalLink size={11} /></a>}
                    {project.repoUrl && <a className="inline-flex items-center gap-1 text-xs link-blue" href={project.repoUrl} target="_blank" rel="noreferrer"><Github size={12} /> Repository</a>}
                  </div>
                </div>
              ))}
            </section>
          )}

          {user.achievements?.length > 0 && (
            <section className="section-card">
              <SectionHeader title="Credentials & achievements" />
              {user.achievements.map((item: any) => (
                <div key={item.id} className="border-b p-4 last:border-b-0" style={{ borderColor: "var(--line)" }}>
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-md border" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
                      <Award size={14} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="text-sm font-semibold">{item.title}</div>
                        <Badge>{item.type || "ACHIEVEMENT"}</Badge>
                      </div>
                      <div className="mt-1 text-xs subtle-text">
                        {[item.issuer, new Date(item.occurredAt).toLocaleDateString(undefined, { month: "short", year: "numeric" })].filter(Boolean).join(" · ")}
                      </div>
                      {item.credentialId && <div className="mt-1 text-[10px] subtle-text">Credential {item.credentialId}</div>}
                      {item.description && <p className="mt-2 text-xs leading-5 subtle-text">{item.description}</p>}
                      {item.url && <a href={item.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs link-blue">View credential <ExternalLink size={11} /></a>}
                    </div>
                  </div>
                </div>
              ))}
            </section>
          )}

          <section className="section-card">
            <SectionHeader title="Session reports" description="Completed work with an attached performance analysis." />
            {user.reports?.length ? (
              user.reports.map((report: any) => (
                <div key={report.id} className="border-b p-4 last:border-b-0" style={{ borderColor: "var(--line)" }}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold">{report.room.title}</div>
                      <p className="mt-1.5 text-xs leading-5 subtle-text">{report.summary}</p>
                    </div>
                    <span className="text-[10px] subtle-text">
                      {report.room.endedAt ? new Date(report.room.endedAt).toLocaleDateString() : ""}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-4 text-xs subtle-text">No completed reports yet.</div>
            )}
          </section>
        </main>

        <aside className="space-y-4">
          <section className="section-card">
            <div className="p-4">
              <div className="text-[10px] font-semibold uppercase tracking-[.07em] subtle-text">Proof score</div>
              <div className="mt-1 text-4xl font-bold tracking-[-0.05em]">{Number(user.globalScore ?? 0).toFixed(1)}</div>
              <div className="mt-1 text-[10px] subtle-text">Longitudinal average across analyzed rooms</div>
            </div>
            {latest && (
              <div className="space-y-4 border-t p-4" style={{ borderColor: "var(--line)" }}>
                {[
                  ["Problem solving", latest.problemSolving],
                  ["Logical thinking", latest.logicalThinking],
                  ["Communication", latest.communication],
                  ["Adaptability", latest.adaptability],
                  ["Accuracy", latest.accuracy],
                  ["Pressure handling", latest.pressureHandling],
                ].map(([label, value]) => (
                  <Metric key={String(label)} label={String(label)} value={Number(value)} />
                ))}
              </div>
            )}
          </section>

          {user.openToWork && user.opportunityPreferences && (
            <section className="section-card p-4">
              <div className="flex items-center gap-2 text-xs font-semibold"><BriefcaseBusiness size={14} /> Open to opportunities</div>
              <div className="mt-3 space-y-3 text-xs">
                {Array.isArray(user.opportunityPreferences.desiredRoles) && user.opportunityPreferences.desiredRoles.length > 0 && (
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-[.06em] subtle-text">Roles</div>
                    <div className="mt-1 flex flex-wrap gap-1">{user.opportunityPreferences.desiredRoles.map((value: string) => <Badge key={value}>{value}</Badge>)}</div>
                  </div>
                )}
                {Array.isArray(user.opportunityPreferences.locations) && user.opportunityPreferences.locations.length > 0 && (
                  <div><span className="subtle-text">Locations:</span> {user.opportunityPreferences.locations.join(", ")}</div>
                )}
                {Array.isArray(user.opportunityPreferences.workplaceTypes) && user.opportunityPreferences.workplaceTypes.length > 0 && (
                  <div><span className="subtle-text">Workplace:</span> {user.opportunityPreferences.workplaceTypes.map((value: string) => value.replaceAll("_", " ")).join(", ")}</div>
                )}
                {user.opportunityPreferences.noticePeriod && (
                  <div><span className="subtle-text">Availability:</span> {user.opportunityPreferences.noticePeriod}</div>
                )}
              </div>
            </section>
          )}

          <section className="section-card p-4">
            <div className="text-xs font-semibold">Skills</div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {user.skills?.length ? (
                user.skills.map((skill: any) => <Badge key={skill.skillId}>{skill.skill.name} · L{skill.level}</Badge>)
              ) : (
                <span className="text-xs subtle-text">No skills added yet.</span>
              )}
            </div>
          </section>

          {user.badges?.length > 0 && (
            <section className="section-card p-4">
              <div className="text-xs font-semibold">Badges</div>
              <div className="mt-3 space-y-2">
                {user.badges.map((item: any) => (
                  <div key={item.badgeId} className="text-xs">
                    <div className="font-medium">{item.badge.name}</div>
                    <div className="mt-0.5 text-[10px] subtle-text">{item.badge.description}</div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
