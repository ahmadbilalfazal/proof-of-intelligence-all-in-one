"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, PageHeader } from "@/components/ui";

export default function Company() {
  const [q, setQ] = useState("");
  const [skill, setSkill] = useState("");
  const { data = [] } = useQuery({
    queryKey: ["candidates", q, skill],
    queryFn: () => api.get<any[]>(`/api/company/candidates?q=${encodeURIComponent(q)}&skill=${encodeURIComponent(skill)}`),
  });

  return (
    <>
      <PageHeader title="Talent" description="Search professional profiles using skills and performance records." />
      <div className="section-card mb-5 p-4">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="relative">
            <Search className="absolute left-3 top-3 subtle-text" size={16} />
            <input className="input pl-10" placeholder="Search people, roles, or expertise" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <input className="input" placeholder="Filter by skill, e.g. system design" value={skill} onChange={(e) => setSkill(e.target.value)} />
        </div>
      </div>

      <div className="section-card">
        <div className="grid grid-cols-[1fr_100px] border-b px-5 py-3 text-xs font-semibold subtle-text md:grid-cols-[1fr_220px_100px]" style={{ borderColor: "var(--line)" }}>
          <span>Candidate</span><span className="hidden md:block">Skills</span><span className="text-right">Score</span>
        </div>
        {data.map((person: any) => (
          <Link href={`/profile/${person.id}`} className="grid grid-cols-[1fr_100px] items-center gap-4 border-b px-5 py-4 last:border-b-0 hover:bg-[var(--surface-subtle)] md:grid-cols-[1fr_220px_100px]" style={{ borderColor: "var(--line)" }} key={person.id}>
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={person.name} size="md" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span className="truncate">{person.name}</span>
                  {person.identityVerifiedAt && <ShieldCheck size={14} style={{ color: "var(--success)" }} />}
                </div>
                <div className="mt-1 truncate text-xs subtle-text">{person.headline ?? "Proof member"}{person.country ? ` · ${person.country}` : ""}</div>
              </div>
            </div>
            <div className="hidden flex-wrap gap-1 md:flex">
              {person.skills.slice(0, 3).map((item: any) => <Badge key={item.skillId}>{item.skill.name}</Badge>)}
            </div>
            <div className="text-right">
              <div className="text-lg font-semibold">{Number(person.globalScore).toFixed(1)}</div>
              <div className="text-[10px] subtle-text">Proof score</div>
            </div>
          </Link>
        ))}
        {!data.length && <div className="p-10 text-center text-sm subtle-text">No candidates match these filters.</div>}
      </div>
    </>
  );
}
