"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Github, Globe, Linkedin, MessageSquare, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { Badge, Metric, PageHeader } from "@/components/ui";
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

  if (!user) return <div className="text-zinc-600">Loading profile…</div>;
  const latest = user.metricSnapshots?.[0];
  const profileAction = (
    <div className="flex flex-wrap items-center gap-2">
      {user.identityVerifiedAt && <Badge><ShieldCheck size={13} className="mr-1" />Identity verified</Badge>}
      {currentUser?.id !== id && (
        <button type="button" onClick={messageMember} disabled={openingConversation} className="btn-primary">
          <MessageSquare size={15} />{openingConversation ? "Opening…" : "Message"}
        </button>
      )}
    </div>
  );

  return <>
    <PageHeader eyebrow="Verified intelligence profile" title={user.name} description={user.headline ?? "Live performance record"} action={profileAction} />
    {messageError && <div className="mb-5 border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">{messageError}</div>}
    <div className="grid gap-6 xl:grid-cols-[.75fr_1.25fr]">
      <aside className="space-y-6">
        <section className="panel p-6">
          <div className="grid h-20 w-20 place-items-center bg-indigo-500/15 text-2xl font-semibold text-indigo-300">{user.name.slice(0, 2).toUpperCase()}</div>
          <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-zinc-500">{user.biography ?? "This member has not added a biography yet."}</p>
          <div className="mt-5 flex gap-3 text-zinc-600">
            {user.website && <a href={user.website} target="_blank" rel="noreferrer" aria-label="Website"><Globe size={18} /></a>}
            {user.githubUrl && <a href={user.githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub"><Github size={18} /></a>}
            {user.linkedinUrl && <a href={user.linkedinUrl} target="_blank" rel="noreferrer" aria-label="LinkedIn"><Linkedin size={18} /></a>}
          </div>
          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-5 text-center">
            <div><div className="font-semibold">{Number(user.globalScore).toFixed(1)}</div><div className="text-[10px] uppercase tracking-[.13em] text-zinc-700">Score</div></div>
            <div><div className="font-semibold">{user._count.followers}</div><div className="text-[10px] uppercase tracking-[.13em] text-zinc-700">Followers</div></div>
            <div><div className="font-semibold">{user._count.following}</div><div className="text-[10px] uppercase tracking-[.13em] text-zinc-700">Following</div></div>
          </div>
        </section>
        <section className="panel p-5"><h2 className="font-semibold">Skills</h2><div className="mt-4 flex flex-wrap gap-2">{user.skills.map((skill: any) => <Badge key={skill.skillId}>{skill.skill.name} • L{skill.level}</Badge>)}</div></section>
      </aside>
      <div className="space-y-6">
        <section className="panel p-6">
          <h2 className="font-semibold">Current intelligence metrics</h2>
          {latest ? <div className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">{[["Problem solving", latest.problemSolving], ["Logical thinking", latest.logicalThinking], ["Creativity", latest.creativity], ["Leadership", latest.leadership], ["Communication", latest.communication], ["Adaptability", latest.adaptability], ["Accuracy", latest.accuracy], ["Pressure handling", latest.pressureHandling]].map(([label, value]) => <Metric key={String(label)} label={String(label)} value={Number(value)} />)}</div> : <div className="mt-5 text-sm text-zinc-600">No analyzed sessions yet.</div>}
        </section>
        <section className="panel p-6">
          <h2 className="font-semibold">Performance reports</h2>
          <div className="mt-5 space-y-3">{user.reports.map((report: any) => <div key={report.id} className="border border-white/10 bg-black/20 p-4"><div className="font-medium">{report.room.title}</div><p className="mt-2 text-sm leading-6 text-zinc-600">{report.summary}</p></div>)}</div>
        </section>
      </div>
    </div>
  </>;
}
