"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays } from "lucide-react";
import { api } from "@/lib/api";
import { Badge, Empty, PageHeader } from "@/components/ui";

export default function Challenges() {
  const { data = [] } = useQuery({ queryKey: ["challenges"], queryFn: () => api.get<any[]>("/api/challenges") });

  return (
    <>
      <PageHeader
        title="Challenges"
        description="Structured prompts for live technical, research, strategy, and reasoning sessions."
      />
      {data.length ? (
        <div className="section-card">
          {data.map((challenge) => (
            <article key={challenge.id} className="grid gap-5 border-b p-5 last:border-b-0 md:grid-cols-[1fr_180px]" style={{ borderColor: "var(--line)" }}>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{challenge.category}</Badge>
                  <Badge>{challenge.difficulty}</Badge>
                  {challenge.sponsoredBy && <span className="text-xs subtle-text">Sponsored by {challenge.sponsoredBy}</span>}
                </div>
                <h2 className="mt-3 text-base font-semibold">{challenge.title}</h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 subtle-text">{challenge.description}</p>
              </div>
              <div className="flex flex-col items-start justify-between gap-4 md:items-end">
                <div className="flex items-center gap-2 text-xs subtle-text">
                  <CalendarDays size={14} />
                  Ends {new Date(challenge.endsAt).toLocaleDateString()}
                </div>
                <Link href={`/rooms?challenge=${challenge.id}`} className="inline-flex items-center gap-1 text-sm link-blue">Open in a room <ArrowRight size={14} /></Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty title="No active challenges" description="New challenges will appear here when participation opens." />
      )}
    </>
  );
}
