"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Search, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Empty, PageHeader } from "@/components/ui";

function PeopleContent() {
  const params = useSearchParams();
  const initial = params.get("q") ?? "";
  const [query, setQuery] = useState(initial);
  const [skill, setSkill] = useState("");
  const [country, setCountry] = useState("");

  useEffect(() => {
    setQuery(params.get("q") ?? "");
  }, [params]);

  const { data = [], isFetching } = useQuery({
    queryKey: ["people", query, skill, country],
    queryFn: () =>
      api.get<any[]>(
        `/api/users?q=${encodeURIComponent(query)}&skill=${encodeURIComponent(skill)}&country=${encodeURIComponent(country)}&limit=100`,
      ),
  });

  return (
    <>
      <PageHeader
        title="People"
        description="Find professionals by what they work on, where they are, and the evidence attached to their profile."
      />

      <section className="section-card mb-4 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_220px_190px]">
          <label className="flex min-h-10 items-center gap-2 rounded-md border px-3" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
            <Search size={15} className="subtle-text" />
            <input
              className="min-w-0 flex-1 border-0 bg-transparent text-sm outline-none"
              placeholder="Name, role, school, or expertise"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <input className="input" placeholder="Skill" value={skill} onChange={(event) => setSkill(event.target.value)} />
          <input className="input" placeholder="Country" value={country} onChange={(event) => setCountry(event.target.value)} />
        </div>
      </section>

      <div className="mb-2 flex items-center justify-between px-1 text-[11px] subtle-text">
        <span>{isFetching ? "Searching…" : `${data.length} people`}</span>
        <span>Ordered by Proof score</span>
      </div>

      {data.length ? (
        <section className="section-card">
          {data.map((person: any) => (
            <Link
              href={`/profile/${person.id}`}
              key={person.id}
              className="grid gap-4 border-b p-4 last:border-b-0 hover:bg-[var(--surface-2)] md:grid-cols-[minmax(0,1fr)_240px_100px] md:items-center"
              style={{ borderColor: "var(--line)" }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={person.name} src={person.avatarUrl} size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{person.name}</span>
                    {person.identityVerifiedAt && <ShieldCheck size={13} style={{ color: "var(--success)" }} />}
                  </div>
                  <div className="mt-1 truncate text-xs subtle-text">{person.headline || "Proof member"}</div>
                  <div className="mt-1 text-[10px] subtle-text">
                    {[person.university, person.country].filter(Boolean).join(" · ") || "Professional profile"}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {person.skills?.slice(0, 4).map((item: any) => (
                  <Badge key={item.skillId}>{item.skill.name}</Badge>
                ))}
              </div>

              <div className="md:text-right">
                <div className="text-lg font-semibold tracking-[-0.03em]">{Number(person.globalScore ?? 0).toFixed(1)}</div>
                <div className="text-[9px] subtle-text">Proof score</div>
              </div>
            </Link>
          ))}
        </section>
      ) : (
        <Empty title="No matching people" description="Try a broader name, skill, or location." />
      )}
    </>
  );
}

export default function PeoplePage() {
  return (
    <Suspense fallback={<div className="text-sm subtle-text">Loading people…</div>}>
      <PeopleContent />
    </Suspense>
  );
}
