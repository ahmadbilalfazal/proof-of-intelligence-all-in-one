"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { Badge, Empty, PageHeader } from "@/components/ui";

export default function Challenges() {
  const { user } = useAuth();
  const canCreateSessions = Boolean(user && ["RECRUITER", "COMPANY_ADMIN", "MODERATOR", "ADMIN"].includes(user.role));
  const { data = [] } = useQuery({
    queryKey: ["challenges"],
    queryFn: () => api.get<any[]>("/api/challenges"),
  });

  return (
    <>
      <PageHeader
        title="Challenges"
        description="Structured prompts you can use to start a live room and create comparable work evidence."
      />

      {data.length ? (
        <section className="section-card">
          <div className="hidden grid-cols-[1fr_160px_150px] gap-4 border-b px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.06em] subtle-text md:grid" style={{ borderColor: "var(--line)" }}>
            <span>Challenge</span><span>Category</span><span>Closes</span>
          </div>
          {data.map((challenge: any) => (
            <article
              key={challenge.id}
              className="grid gap-4 border-b p-4 last:border-b-0 md:grid-cols-[1fr_160px_150px] md:items-center"
              style={{ borderColor: "var(--line)" }}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold">{challenge.title}</h2>
                  <Badge>{challenge.difficulty}</Badge>
                </div>
                <p className="mt-1.5 line-clamp-2 max-w-2xl text-xs leading-5 subtle-text">{challenge.description}</p>
                {canCreateSessions && (
                  <Link
                    href={`/rooms?challenge=${challenge.id}`}
                    className="mt-3 inline-flex items-center gap-1 text-xs link-blue"
                  >
                    Create private session <ArrowRight size={12} />
                  </Link>
                )}
              </div>
              <div className="text-xs">
                <div className="font-medium">{challenge.category}</div>
                {challenge.sponsoredBy && <div className="mt-1 text-[10px] subtle-text">by {challenge.sponsoredBy}</div>}
              </div>
              <div className="flex items-center gap-2 text-xs subtle-text">
                <CalendarDays size={14} />
                {new Date(challenge.endsAt).toLocaleDateString()}
              </div>
            </article>
          ))}
        </section>
      ) : (
        <Empty title="No active challenges" description="New challenges will appear here when participation opens." />
      )}
    </>
  );
}
