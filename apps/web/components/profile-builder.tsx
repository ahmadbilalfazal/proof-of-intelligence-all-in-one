"use client";

import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  BriefcaseBusiness,
  FolderKanban,
  GraduationCap,
  Pencil,
  Plus,
  Star,
  Target,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { Badge, SectionHeader } from "@/components/ui";

type Tab = "experience" | "education" | "projects" | "credentials" | "featured" | "skills" | "preferences";

const tabs: Array<{ value: Tab; label: string; icon: any }> = [
  { value: "experience", label: "Experience", icon: BriefcaseBusiness },
  { value: "education", label: "Education", icon: GraduationCap },
  { value: "projects", label: "Projects", icon: FolderKanban },
  { value: "credentials", label: "Credentials", icon: Award },
  { value: "featured", label: "Featured", icon: Star },
  { value: "skills", label: "Skills", icon: Wrench },
  { value: "preferences", label: "Opportunities", icon: Target },
];

function dateInput(value?: string | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function isoDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`).toISOString();
}

function splitList(value: string) {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

export function ProfileBuilder({ profile }: { profile: any }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("experience");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const blankExperience = {
    company: "", title: "", description: "", employmentType: "", location: "",
    startDate: "", endDate: "", current: false,
  };
  const blankEducation = {
    institution: "", degree: "", field: "", grade: "", activities: "", description: "",
    startDate: "", endDate: "",
  };
  const blankProject = {
    name: "", subtitle: "", description: "", url: "", repoUrl: "", imageUrl: "",
    startDate: "", endDate: "",
  };
  const blankCredential = {
    title: "", description: "", type: "CERTIFICATION", issuer: "", credentialId: "",
    url: "", occurredAt: "", expiresAt: "",
  };
  const blankFeatured = {
    type: "LINK", title: "", description: "", url: "", referenceId: "", sortOrder: 0,
  };

  const [experience, setExperience] = useState(blankExperience);
  const [education, setEducation] = useState(blankEducation);
  const [project, setProject] = useState(blankProject);
  const [credential, setCredential] = useState(blankCredential);
  const [featured, setFeatured] = useState(blankFeatured);
  const [skills, setSkills] = useState<Array<{ name: string; level: number }>>(
    (profile.skills ?? []).map((item: any) => ({ name: item.skill.name, level: item.level })),
  );
  const [skillName, setSkillName] = useState("");
  const [skillLevel, setSkillLevel] = useState(3);

  const preferences = profile.opportunityPreferences ?? {};
  const [opportunity, setOpportunity] = useState({
    openToWork: Boolean(profile.openToWork),
    desiredRoles: Array.isArray(preferences.desiredRoles) ? preferences.desiredRoles.join(", ") : "",
    locations: Array.isArray(preferences.locations) ? preferences.locations.join(", ") : "",
    workplaceTypes: Array.isArray(preferences.workplaceTypes) ? preferences.workplaceTypes : [],
    employmentTypes: Array.isArray(preferences.employmentTypes) ? preferences.employmentTypes : [],
    noticePeriod: preferences.noticePeriod ?? "",
    salaryMin: preferences.salaryMin != null ? String(preferences.salaryMin) : "",
    salaryCurrency: preferences.salaryCurrency ?? "USD",
  });

  async function refresh() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["profile", profile.id] }),
      qc.invalidateQueries({ queryKey: ["me"] }),
    ]);
  }

  function done(message: string) {
    setNotice(message);
    setEditingId(null);
  }

  const saveExperience = useMutation({
    mutationFn: () => {
      const body = {
        company: experience.company,
        title: experience.title,
        description: experience.description || null,
        employmentType: experience.employmentType || null,
        location: experience.location || null,
        startDate: isoDate(experience.startDate),
        endDate: experience.current || !experience.endDate ? null : isoDate(experience.endDate),
        current: experience.current,
      };
      return editingId
        ? api.patch(`/api/users/me/experiences/${editingId}`, body)
        : api.post("/api/users/me/experiences", body);
    },
    onSuccess: async () => {
      setExperience(blankExperience);
      done("Experience saved.");
      await refresh();
    },
  });

  const saveEducation = useMutation({
    mutationFn: () => {
      const body = {
        institution: education.institution,
        degree: education.degree,
        field: education.field || null,
        grade: education.grade || null,
        activities: education.activities || null,
        description: education.description || null,
        startDate: isoDate(education.startDate),
        endDate: education.endDate ? isoDate(education.endDate) : null,
      };
      return editingId
        ? api.patch(`/api/users/me/educations/${editingId}`, body)
        : api.post("/api/users/me/educations", body);
    },
    onSuccess: async () => {
      setEducation(blankEducation);
      done("Education saved.");
      await refresh();
    },
  });

  const saveProject = useMutation({
    mutationFn: () => {
      const body = {
        name: project.name,
        subtitle: project.subtitle || null,
        description: project.description,
        url: project.url || null,
        repoUrl: project.repoUrl || null,
        imageUrl: project.imageUrl || null,
        startDate: project.startDate ? isoDate(project.startDate) : null,
        endDate: project.endDate ? isoDate(project.endDate) : null,
      };
      return editingId
        ? api.patch(`/api/users/me/projects/${editingId}`, body)
        : api.post("/api/users/me/projects", body);
    },
    onSuccess: async () => {
      setProject(blankProject);
      done("Project saved.");
      await refresh();
    },
  });

  const saveCredential = useMutation({
    mutationFn: () => {
      const body = {
        title: credential.title,
        description: credential.description || null,
        type: credential.type,
        issuer: credential.issuer || null,
        credentialId: credential.credentialId || null,
        url: credential.url || null,
        occurredAt: isoDate(credential.occurredAt),
        expiresAt: credential.expiresAt ? isoDate(credential.expiresAt) : null,
      };
      return editingId
        ? api.patch(`/api/users/me/achievements/${editingId}`, body)
        : api.post("/api/users/me/achievements", body);
    },
    onSuccess: async () => {
      setCredential(blankCredential);
      done("Credential saved.");
      await refresh();
    },
  });

  const saveFeatured = useMutation({
    mutationFn: () => {
      const body = {
        type: featured.type,
        title: featured.title,
        description: featured.description || null,
        url: featured.url || null,
        referenceId: featured.referenceId || null,
        sortOrder: Number(featured.sortOrder),
      };
      return editingId
        ? api.patch(`/api/users/me/featured/${editingId}`, body)
        : api.post("/api/users/me/featured", body);
    },
    onSuccess: async () => {
      setFeatured(blankFeatured);
      done("Featured item saved.");
      await refresh();
    },
  });

  const remove = useMutation({
    mutationFn: ({ type, id }: { type: string; id: string }) =>
      api.delete(`/api/users/me/${type}/${id}`),
    onSuccess: async () => {
      setNotice("Profile item removed.");
      setEditingId(null);
      await refresh();
    },
  });

  const saveSkills = useMutation({
    mutationFn: () => api.put("/api/users/me/skills", { skills }),
    onSuccess: async () => {
      setNotice("Skills updated.");
      await refresh();
    },
  });

  const savePreferences = useMutation({
    mutationFn: () =>
      api.put("/api/users/me/opportunity-preferences", {
        openToWork: opportunity.openToWork,
        desiredRoles: splitList(opportunity.desiredRoles),
        locations: splitList(opportunity.locations),
        workplaceTypes: opportunity.workplaceTypes,
        employmentTypes: opportunity.employmentTypes,
        noticePeriod: opportunity.noticePeriod || null,
        salaryMin: opportunity.salaryMin ? Number(opportunity.salaryMin) : null,
        salaryCurrency: opportunity.salaryMin ? opportunity.salaryCurrency : null,
      }),
    onSuccess: async () => {
      setNotice("Opportunity preferences updated.");
      await refresh();
    },
  });

  const currentMutation = useMemo(() => {
    if (tab === "experience") return saveExperience;
    if (tab === "education") return saveEducation;
    if (tab === "projects") return saveProject;
    if (tab === "credentials") return saveCredential;
    if (tab === "featured") return saveFeatured;
    return null;
  }, [tab, saveExperience, saveEducation, saveProject, saveCredential, saveFeatured]);

  function editExperience(item: any) {
    setEditingId(item.id);
    setExperience({
      company: item.company ?? "",
      title: item.title ?? "",
      description: item.description ?? "",
      employmentType: item.employmentType ?? "",
      location: item.location ?? "",
      startDate: dateInput(item.startDate),
      endDate: dateInput(item.endDate),
      current: Boolean(item.current),
    });
  }

  function editEducation(item: any) {
    setEditingId(item.id);
    setEducation({
      institution: item.institution ?? "",
      degree: item.degree ?? "",
      field: item.field ?? "",
      grade: item.grade ?? "",
      activities: item.activities ?? "",
      description: item.description ?? "",
      startDate: dateInput(item.startDate),
      endDate: dateInput(item.endDate),
    });
  }

  function editProject(item: any) {
    setEditingId(item.id);
    setProject({
      name: item.name ?? "",
      subtitle: item.subtitle ?? "",
      description: item.description ?? "",
      url: item.url ?? "",
      repoUrl: item.repoUrl ?? "",
      imageUrl: item.imageUrl ?? "",
      startDate: dateInput(item.startDate),
      endDate: dateInput(item.endDate),
    });
  }

  function editCredential(item: any) {
    setEditingId(item.id);
    setCredential({
      title: item.title ?? "",
      description: item.description ?? "",
      type: item.type ?? "ACHIEVEMENT",
      issuer: item.issuer ?? "",
      credentialId: item.credentialId ?? "",
      url: item.url ?? "",
      occurredAt: dateInput(item.occurredAt),
      expiresAt: dateInput(item.expiresAt),
    });
  }

  function editFeatured(item: any) {
    setEditingId(item.id);
    setFeatured({
      type: item.type ?? "LINK",
      title: item.title ?? "",
      description: item.description ?? "",
      url: item.url ?? "",
      referenceId: item.referenceId ?? "",
      sortOrder: item.sortOrder ?? 0,
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setExperience(blankExperience);
    setEducation(blankEducation);
    setProject(blankProject);
    setCredential(blankCredential);
    setFeatured(blankFeatured);
  }

  function toggleArray(key: "workplaceTypes" | "employmentTypes", value: string) {
    setOpportunity((current: any) => ({
      ...current,
      [key]: current[key].includes(value)
        ? current[key].filter((item: string) => item !== value)
        : [...current[key], value],
    }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    currentMutation?.mutate();
  }

  return (
    <section className="section-card mt-4">
      <SectionHeader
        title="Profile builder"
        description="Build a professional record you can use instead of resending a résumé."
      />

      <div className="flex gap-1 overflow-x-auto border-b px-2" style={{ borderColor: "var(--line)" }}>
        {tabs.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => {
              setTab(item.value);
              cancelEdit();
            }}
            className="flex whitespace-nowrap border-b-2 items-center gap-1.5 px-3 py-2.5 text-[11px] font-semibold"
            style={{
              borderColor: tab === item.value ? "var(--ink)" : "transparent",
              color: tab === item.value ? "var(--ink)" : "var(--muted)",
            }}
          >
            <item.icon size={13} /> {item.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="mx-4 mt-4 flex items-center justify-between rounded-md border px-3 py-2 text-xs" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")}><X size={13} /></button>
        </div>
      )}

      {tab === "experience" && (
        <div className="grid lg:grid-cols-[1fr_1.15fr]">
          <div className="border-b p-4 lg:border-b-0 lg:border-r" style={{ borderColor: "var(--line)" }}>
            <div className="mb-3 flex items-center justify-between">
              <div className="text-xs font-semibold">Your experience</div>
              <button type="button" onClick={() => { cancelEdit(); setExperience(blankExperience); }} className="btn-quiet !min-h-7 !px-2"><Plus size={13} /> Add</button>
            </div>
            <div className="space-y-2">
              {(profile.experiences ?? []).map((item: any) => (
                <div key={item.id} className="rounded-md border p-3" style={{ borderColor: "var(--line)" }}>
                  <div className="text-xs font-semibold">{item.title}</div>
                  <div className="mt-1 text-[10px] subtle-text">{item.company}</div>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => editExperience(item)} className="btn-quiet !min-h-7 !px-2"><Pencil size={12} /> Edit</button>
                    <button type="button" onClick={() => remove.mutate({ type: "experiences", id: item.id })} className="btn-quiet !min-h-7 !px-2"><Trash2 size={12} /> Remove</button>
                  </div>
                </div>
              ))}
              {!profile.experiences?.length && <div className="text-xs subtle-text">Add your work history.</div>}
            </div>
          </div>

          <form onSubmit={submit} className="p-4">
            <div className="mb-3 text-xs font-semibold">{editingId ? "Edit experience" : "Add experience"}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required className="input" placeholder="Job title" value={experience.title} onChange={(e) => setExperience({ ...experience, title: e.target.value })} />
              <input required className="input" placeholder="Company" value={experience.company} onChange={(e) => setExperience({ ...experience, company: e.target.value })} />
              <input className="input" placeholder="Employment type" value={experience.employmentType} onChange={(e) => setExperience({ ...experience, employmentType: e.target.value })} />
              <input className="input" placeholder="Location" value={experience.location} onChange={(e) => setExperience({ ...experience, location: e.target.value })} />
              <div><label className="label">Start</label><input required type="date" className="input" value={experience.startDate} onChange={(e) => setExperience({ ...experience, startDate: e.target.value })} /></div>
              <div><label className="label">End</label><input type="date" disabled={experience.current} className="input" value={experience.endDate} onChange={(e) => setExperience({ ...experience, endDate: e.target.value })} /></div>
              <label className="flex items-center gap-2 text-xs sm:col-span-2"><input type="checkbox" checked={experience.current} onChange={(e) => setExperience({ ...experience, current: e.target.checked, endDate: e.target.checked ? "" : experience.endDate })} /> I currently work here</label>
              <textarea className="input min-h-24 resize-y sm:col-span-2" placeholder="What did you own, change, or achieve?" value={experience.description} onChange={(e) => setExperience({ ...experience, description: e.target.value })} />
            </div>
            {saveExperience.error && <div className="form-error mt-3">{saveExperience.error.message}</div>}
            <div className="mt-4 flex justify-end gap-2">{editingId && <button type="button" onClick={cancelEdit} className="btn-secondary">Cancel</button>}<button disabled={saveExperience.isPending} className="btn-primary">{editingId ? "Save changes" : "Add experience"}</button></div>
          </form>
        </div>
      )}

      {tab === "education" && (
        <div className="grid lg:grid-cols-[1fr_1.15fr]">
          <div className="border-b p-4 lg:border-b-0 lg:border-r" style={{ borderColor: "var(--line)" }}>
            <div className="mb-3 text-xs font-semibold">Education</div>
            <div className="space-y-2">
              {(profile.educations ?? []).map((item: any) => (
                <div key={item.id} className="rounded-md border p-3" style={{ borderColor: "var(--line)" }}>
                  <div className="text-xs font-semibold">{item.institution}</div>
                  <div className="mt-1 text-[10px] subtle-text">{item.degree}{item.field ? ` · ${item.field}` : ""}</div>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => editEducation(item)} className="btn-quiet !min-h-7 !px-2"><Pencil size={12} /> Edit</button>
                    <button type="button" onClick={() => remove.mutate({ type: "educations", id: item.id })} className="btn-quiet !min-h-7 !px-2"><Trash2 size={12} /> Remove</button>
                  </div>
                </div>
              ))}
              {!profile.educations?.length && <div className="text-xs subtle-text">Add education, training, or formal study.</div>}
            </div>
          </div>
          <form onSubmit={submit} className="p-4">
            <div className="mb-3 text-xs font-semibold">{editingId ? "Edit education" : "Add education"}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required className="input sm:col-span-2" placeholder="Institution" value={education.institution} onChange={(e) => setEducation({ ...education, institution: e.target.value })} />
              <input required className="input" placeholder="Degree / qualification" value={education.degree} onChange={(e) => setEducation({ ...education, degree: e.target.value })} />
              <input className="input" placeholder="Field of study" value={education.field} onChange={(e) => setEducation({ ...education, field: e.target.value })} />
              <input className="input" placeholder="Grade / GPA" value={education.grade} onChange={(e) => setEducation({ ...education, grade: e.target.value })} />
              <input className="input" placeholder="Activities & societies" value={education.activities} onChange={(e) => setEducation({ ...education, activities: e.target.value })} />
              <div><label className="label">Start</label><input required type="date" className="input" value={education.startDate} onChange={(e) => setEducation({ ...education, startDate: e.target.value })} /></div>
              <div><label className="label">End</label><input type="date" className="input" value={education.endDate} onChange={(e) => setEducation({ ...education, endDate: e.target.value })} /></div>
              <textarea className="input min-h-24 resize-y sm:col-span-2" placeholder="Focus, thesis, honors, relevant work…" value={education.description} onChange={(e) => setEducation({ ...education, description: e.target.value })} />
            </div>
            {saveEducation.error && <div className="form-error mt-3">{saveEducation.error.message}</div>}
            <div className="mt-4 flex justify-end gap-2">{editingId && <button type="button" onClick={cancelEdit} className="btn-secondary">Cancel</button>}<button disabled={saveEducation.isPending} className="btn-primary">{editingId ? "Save changes" : "Add education"}</button></div>
          </form>
        </div>
      )}

      {tab === "projects" && (
        <div className="grid lg:grid-cols-[1fr_1.15fr]">
          <div className="border-b p-4 lg:border-b-0 lg:border-r" style={{ borderColor: "var(--line)" }}>
            <div className="mb-3 text-xs font-semibold">Projects & portfolio</div>
            <div className="space-y-2">
              {(profile.projects ?? []).map((item: any) => (
                <div key={item.id} className="rounded-md border p-3" style={{ borderColor: "var(--line)" }}>
                  <div className="text-xs font-semibold">{item.name}</div>
                  {item.subtitle && <div className="mt-1 text-[10px] subtle-text">{item.subtitle}</div>}
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => editProject(item)} className="btn-quiet !min-h-7 !px-2"><Pencil size={12} /> Edit</button>
                    <button type="button" onClick={() => remove.mutate({ type: "projects", id: item.id })} className="btn-quiet !min-h-7 !px-2"><Trash2 size={12} /> Remove</button>
                  </div>
                </div>
              ))}
              {!profile.projects?.length && <div className="text-xs subtle-text">Add work you can show, not just describe.</div>}
            </div>
          </div>
          <form onSubmit={submit} className="p-4">
            <div className="mb-3 text-xs font-semibold">{editingId ? "Edit project" : "Add project"}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required className="input" placeholder="Project name" value={project.name} onChange={(e) => setProject({ ...project, name: e.target.value })} />
              <input className="input" placeholder="Short descriptor" value={project.subtitle} onChange={(e) => setProject({ ...project, subtitle: e.target.value })} />
              <textarea required minLength={10} className="input min-h-28 resize-y sm:col-span-2" placeholder="What did you build, why, and what changed?" value={project.description} onChange={(e) => setProject({ ...project, description: e.target.value })} />
              <input type="url" className="input" placeholder="Project URL" value={project.url} onChange={(e) => setProject({ ...project, url: e.target.value })} />
              <input type="url" className="input" placeholder="Repository URL" value={project.repoUrl} onChange={(e) => setProject({ ...project, repoUrl: e.target.value })} />
              <input type="url" className="input sm:col-span-2" placeholder="Preview image URL" value={project.imageUrl} onChange={(e) => setProject({ ...project, imageUrl: e.target.value })} />
              <div><label className="label">Start</label><input type="date" className="input" value={project.startDate} onChange={(e) => setProject({ ...project, startDate: e.target.value })} /></div>
              <div><label className="label">End</label><input type="date" className="input" value={project.endDate} onChange={(e) => setProject({ ...project, endDate: e.target.value })} /></div>
            </div>
            {saveProject.error && <div className="form-error mt-3">{saveProject.error.message}</div>}
            <div className="mt-4 flex justify-end gap-2">{editingId && <button type="button" onClick={cancelEdit} className="btn-secondary">Cancel</button>}<button disabled={saveProject.isPending} className="btn-primary">{editingId ? "Save changes" : "Add project"}</button></div>
          </form>
        </div>
      )}

      {tab === "credentials" && (
        <div className="grid lg:grid-cols-[1fr_1.15fr]">
          <div className="border-b p-4 lg:border-b-0 lg:border-r" style={{ borderColor: "var(--line)" }}>
            <div className="mb-3 text-xs font-semibold">Credentials & achievements</div>
            <div className="space-y-2">
              {(profile.achievements ?? []).map((item: any) => (
                <div key={item.id} className="rounded-md border p-3" style={{ borderColor: "var(--line)" }}>
                  <div className="flex items-center gap-2"><div className="text-xs font-semibold">{item.title}</div><Badge>{item.type ?? "ACHIEVEMENT"}</Badge></div>
                  {item.issuer && <div className="mt-1 text-[10px] subtle-text">{item.issuer}</div>}
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => editCredential(item)} className="btn-quiet !min-h-7 !px-2"><Pencil size={12} /> Edit</button>
                    <button type="button" onClick={() => remove.mutate({ type: "achievements", id: item.id })} className="btn-quiet !min-h-7 !px-2"><Trash2 size={12} /> Remove</button>
                  </div>
                </div>
              ))}
              {!profile.achievements?.length && <div className="text-xs subtle-text">Add certifications, awards, publications, and achievements.</div>}
            </div>
          </div>
          <form onSubmit={submit} className="p-4">
            <div className="mb-3 text-xs font-semibold">{editingId ? "Edit credential" : "Add credential"}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select className="input" value={credential.type} onChange={(e) => setCredential({ ...credential, type: e.target.value })}>
                <option value="CERTIFICATION">Certification</option>
                <option value="AWARD">Award</option>
                <option value="PUBLICATION">Publication</option>
                <option value="ACHIEVEMENT">Achievement</option>
              </select>
              <input required className="input" placeholder="Title" value={credential.title} onChange={(e) => setCredential({ ...credential, title: e.target.value })} />
              <input className="input" placeholder="Issuer / organization" value={credential.issuer} onChange={(e) => setCredential({ ...credential, issuer: e.target.value })} />
              <input className="input" placeholder="Credential ID" value={credential.credentialId} onChange={(e) => setCredential({ ...credential, credentialId: e.target.value })} />
              <div><label className="label">Issued / achieved</label><input required type="date" className="input" value={credential.occurredAt} onChange={(e) => setCredential({ ...credential, occurredAt: e.target.value })} /></div>
              <div><label className="label">Expires <span className="label-optional">optional</span></label><input type="date" className="input" value={credential.expiresAt} onChange={(e) => setCredential({ ...credential, expiresAt: e.target.value })} /></div>
              <input type="url" className="input sm:col-span-2" placeholder="Credential / publication URL" value={credential.url} onChange={(e) => setCredential({ ...credential, url: e.target.value })} />
              <textarea className="input min-h-24 resize-y sm:col-span-2" placeholder="Context or significance" value={credential.description} onChange={(e) => setCredential({ ...credential, description: e.target.value })} />
            </div>
            {saveCredential.error && <div className="form-error mt-3">{saveCredential.error.message}</div>}
            <div className="mt-4 flex justify-end gap-2">{editingId && <button type="button" onClick={cancelEdit} className="btn-secondary">Cancel</button>}<button disabled={saveCredential.isPending} className="btn-primary">{editingId ? "Save changes" : "Add credential"}</button></div>
          </form>
        </div>
      )}

      {tab === "featured" && (
        <div className="grid lg:grid-cols-[1fr_1.15fr]">
          <div className="border-b p-4 lg:border-b-0 lg:border-r" style={{ borderColor: "var(--line)" }}>
            <div className="mb-3 text-xs font-semibold">Featured work</div>
            <div className="space-y-2">
              {(profile.featuredItems ?? []).map((item: any) => (
                <div key={item.id} className="rounded-md border p-3" style={{ borderColor: "var(--line)" }}>
                  <div className="flex items-center gap-2"><div className="text-xs font-semibold">{item.title}</div><Badge>{item.type}</Badge></div>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => editFeatured(item)} className="btn-quiet !min-h-7 !px-2"><Pencil size={12} /> Edit</button>
                    <button type="button" onClick={() => remove.mutate({ type: "featured", id: item.id })} className="btn-quiet !min-h-7 !px-2"><Trash2 size={12} /> Remove</button>
                  </div>
                </div>
              ))}
              {!profile.featuredItems?.length && <div className="text-xs subtle-text">Pin the work that best represents you.</div>}
            </div>
          </div>
          <form onSubmit={submit} className="p-4">
            <div className="mb-3 text-xs font-semibold">{editingId ? "Edit featured item" : "Add featured item"}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select className="input" value={featured.type} onChange={(e) => setFeatured({ ...featured, type: e.target.value })}>
                <option value="LINK">External work</option>
                <option value="PROJECT">Project</option>
                <option value="ACHIEVEMENT">Credential / achievement</option>
                <option value="PROOF">Proof evidence</option>
              </select>
              <input type="number" min={0} max={20} className="input" placeholder="Order" value={featured.sortOrder} onChange={(e) => setFeatured({ ...featured, sortOrder: Number(e.target.value) })} />
              <input required className="input sm:col-span-2" placeholder="Title" value={featured.title} onChange={(e) => setFeatured({ ...featured, title: e.target.value })} />
              <textarea className="input min-h-24 resize-y sm:col-span-2" placeholder="Why should someone look at this?" value={featured.description} onChange={(e) => setFeatured({ ...featured, description: e.target.value })} />
              <input type="url" className="input" placeholder="URL" value={featured.url} onChange={(e) => setFeatured({ ...featured, url: e.target.value })} />
              <input className="input" placeholder="Proof/project reference ID (optional)" value={featured.referenceId} onChange={(e) => setFeatured({ ...featured, referenceId: e.target.value })} />
            </div>
            {saveFeatured.error && <div className="form-error mt-3">{saveFeatured.error.message}</div>}
            <div className="mt-4 flex justify-end gap-2">{editingId && <button type="button" onClick={cancelEdit} className="btn-secondary">Cancel</button>}<button disabled={saveFeatured.isPending} className="btn-primary">{editingId ? "Save changes" : "Add featured item"}</button></div>
          </form>
        </div>
      )}

      {tab === "skills" && (
        <div className="p-4">
          <div className="max-w-3xl">
            <div className="text-xs font-semibold">Skills</div>
            <p className="mt-1 text-xs subtle-text">Keep this focused on skills you want associated with your professional identity.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {skills.map((item, index) => (
                <button key={`${item.name}-${index}`} type="button" onClick={() => setSkills((current) => current.filter((_, i) => i !== index))}>
                  <Badge>{item.name} · L{item.level} ×</Badge>
                </button>
              ))}
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_140px_auto]">
              <input className="input" placeholder="Add skill" value={skillName} onChange={(e) => setSkillName(e.target.value)} />
              <select className="input" value={skillLevel} onChange={(e) => setSkillLevel(Number(e.target.value))}>
                {[1,2,3,4,5].map((level) => <option key={level} value={level}>Level {level}</option>)}
              </select>
              <button type="button" className="btn-secondary" onClick={() => {
                const name = skillName.trim();
                if (!name || skills.some((item) => item.name.toLowerCase() === name.toLowerCase())) return;
                setSkills((current) => [...current, { name, level: skillLevel }]);
                setSkillName("");
              }}><Plus size={14} /> Add</button>
            </div>
            {saveSkills.error && <div className="form-error mt-3">{saveSkills.error.message}</div>}
            <div className="mt-4 flex justify-end"><button type="button" onClick={() => saveSkills.mutate()} disabled={saveSkills.isPending} className="btn-primary">Save skills</button></div>
          </div>
        </div>
      )}

      {tab === "preferences" && (
        <div className="p-4">
          <div className="max-w-3xl">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={opportunity.openToWork} onChange={(e) => setOpportunity({ ...opportunity, openToWork: e.target.checked })} />
              Open to opportunities
            </label>
            <p className="mt-1 text-xs subtle-text">These preferences help Proof surface more relevant roles and give hiring teams better context.</p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div><label className="label">Desired roles</label><input className="input" value={opportunity.desiredRoles} onChange={(e) => setOpportunity({ ...opportunity, desiredRoles: e.target.value })} placeholder="Product Manager, Strategy Lead" /></div>
              <div><label className="label">Preferred locations</label><input className="input" value={opportunity.locations} onChange={(e) => setOpportunity({ ...opportunity, locations: e.target.value })} placeholder="Lahore, Dubai, Remote" /></div>
              <div className="sm:col-span-2">
                <label className="label">Workplace</label>
                <div className="flex flex-wrap gap-2">
                  {["ONSITE","HYBRID","REMOTE"].map((value) => <label key={value} className="flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs" style={{ borderColor: "var(--line)" }}><input type="checkbox" checked={opportunity.workplaceTypes.includes(value)} onChange={() => toggleArray("workplaceTypes", value)} /> {value.replaceAll("_"," ")}</label>)}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="label">Employment</label>
                <div className="flex flex-wrap gap-2">
                  {["FULL_TIME","PART_TIME","CONTRACT","INTERNSHIP","TEMPORARY"].map((value) => <label key={value} className="flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs" style={{ borderColor: "var(--line)" }}><input type="checkbox" checked={opportunity.employmentTypes.includes(value)} onChange={() => toggleArray("employmentTypes", value)} /> {value.replaceAll("_"," ")}</label>)}
                </div>
              </div>
              <div><label className="label">Notice period</label><input className="input" value={opportunity.noticePeriod} onChange={(e) => setOpportunity({ ...opportunity, noticePeriod: e.target.value })} placeholder="Immediately / 30 days" /></div>
              <div className="grid grid-cols-[1fr_90px] gap-2">
                <div><label className="label">Minimum salary</label><input type="number" min={0} className="input" value={opportunity.salaryMin} onChange={(e) => setOpportunity({ ...opportunity, salaryMin: e.target.value })} /></div>
                <div><label className="label">Currency</label><input className="input uppercase" maxLength={3} value={opportunity.salaryCurrency} onChange={(e) => setOpportunity({ ...opportunity, salaryCurrency: e.target.value.toUpperCase() })} /></div>
              </div>
            </div>

            {savePreferences.error && <div className="form-error mt-3">{savePreferences.error.message}</div>}
            <div className="mt-5 flex justify-end"><button type="button" onClick={() => savePreferences.mutate()} disabled={savePreferences.isPending} className="btn-primary">Save preferences</button></div>
          </div>
        </div>
      )}
    </section>
  );
}
