"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Github, Globe, Linkedin, MessageSquare, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Metric } from "@/components/ui";
import { useAuth } from "@/components/auth-provider";

export default function Profile() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const [openingConversation, setOpeningConversation] = useState(false);
  const [messageError, setMessageError] = useState("");
  const { data: user } = useQuery({ queryKey: ["profile", id], queryFn: () => api.get<any>(`/api/users/${id}`) });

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

  if (!user) return <div className="text-sm subtle-text">Loading profile…</div>;
  const latest = user.metricSnapshots?.[0];

  return (
    <>
      <section className="section-card overflow-hidden">
        <div className="h-28 bg-[linear-gradient(120deg,#dfeaf5,#eef3f7)] dark:bg-none" />
        <div className="px-5 pb-5 sm:px-7">
          <div className="-mt-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex min-w-0 items-end gap-4">
              <div className="rounded-full border-4 border-[var(--surface)]"><Avatar name={user.name} size="lg" /></div>
              <div className="min-w-0 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-[-0.03em]">{user.name}</h1>
                  {user.identityVerifiedAt && <Badge><ShieldCheck size={12} /> Verified</Badge>}
                </div>
                <p className="mt-1 text-sm subtle-text">{user.headline ?? "Proof member"}</p>
              </div>
            </div>
            {currentUser?.id !== id && (
              <button type="button" onClick={messageMember} disabled={openingConversation} className="btn-primary">
                <MessageSquare size={15} /> {openingConversation ? "Opening…" : "Message"}
              </button>
            )}
          </div>
          {messageError && <div className="form-error mt-4">{messageError}</div>}
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm subtle-text">
            {user.country && <span>{user.country}</span>}
            {user.university && <span>{user.university}</span>}
            <span>{user._count.followers} followers</span>
            <span>{user._count.following} following</span>
          </div>
        </div>
      </section>

      <div className="mt-5 content-grid">
        <div className="space-y-5">
          <section className="section-card p-5">
            <h2 className="text-base font-semibold">About</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 subtle-text">{user.biography ?? "This member has not added a biography yet."}</p>
            <div className="mt-4 flex gap-4 subtle-text">
              {user.website && <a href={user.website} target="_blank" rel="noreferrer" aria-label="Website"><Globe size={18} /></a>}
              {user.githubUrl && <a href={user.githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub"><Github size={18} /></a>}
              {user.linkedinUrl && <a href={user.linkedinUrl} target="_blank" rel="noreferrer" aria-label="LinkedIn"><Linkedin size={18} /></a>}
            </div>
          </section>

          <section className="section-card">
            <div className="section-card-header"><h2>Performance</h2><strong className="text-xl">{Number(user.globalScore).toFixed(1)}</strong></div>
            {latest ? (
              <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2">
                {[
                  ["Problem solving", latest.problemSolving],
                  ["Logical thinking", latest.logicalThinking],
                  ["Creativity", latest.creativity],
                  ["Leadership", latest.leadership],
                  ["Communication", latest.communication],
                  ["Adaptability", latest.adaptability],
                  ["Accuracy", latest.accuracy],
                  ["Pressure handling", latest.pressureHandling],
                ].map(([label, value]) => <Metric key={String(label)} label={String(label)} value={Number(value)} />)}
              </div>
            ) : <div className="p-5 text-sm subtle-text">No analyzed sessions yet.</div>}
          </section>

          <section className="section-card">
            <div className="section-card-header"><h2>Session reports</h2></div>
            {user.reports?.length ? user.reports.map((report: any) => (
              <div key={report.id} className="border-b p-5 last:border-b-0" style={{ borderColor: "var(--line)" }}>
                <div className="text-sm font-semibold">{report.room.title}</div>
                <p className="mt-2 text-sm leading-6 subtle-text">{report.summary}</p>
              </div>
            )) : <div className="p-5 text-sm subtle-text">No completed reports yet.</div>}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="section-card p-5">
            <h2 className="text-sm font-semibold">Skills</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {user.skills.map((skill: any) => <Badge key={skill.skillId}>{skill.skill.name} · L{skill.level}</Badge>)}
            </div>
          </section>
          <section className="section-card p-5">
            <h2 className="text-sm font-semibold">Profile overview</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between"><span className="subtle-text">Proof score</span><strong>{Number(user.globalScore).toFixed(1)}</strong></div>
              <div className="flex justify-between"><span className="subtle-text">Reports</span><strong>{user.reports?.length ?? 0}</strong></div>
              <div className="flex justify-between"><span className="subtle-text">Followers</span><strong>{user._count.followers}</strong></div>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
