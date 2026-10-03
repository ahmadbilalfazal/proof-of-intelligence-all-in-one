"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Avatar, PageHeader } from "@/components/ui";

export default function Rankings() {
  const [period, setPeriod] = useState("all");
  const { data = [] } = useQuery({ queryKey: ["rankings", period], queryFn: () => api.get<any[]>(`/api/challenges/rankings?period=${period}`) });

  return (
    <>
      <PageHeader
        title="People"
        description="Explore performance records built from analyzed live sessions."
        action={
          <div className="flex gap-1 rounded-lg border p-1" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
            {["weekly", "monthly", "all"].map((value) => (
              <button
                key={value}
                onClick={() => setPeriod(value)}
                className="rounded-md px-3 py-1.5 text-xs font-semibold capitalize"
                style={period === value ? { background: "var(--surface-subtle)", color: "var(--ink)" } : { color: "var(--muted)" }}
              >
                {value}
              </button>
            ))}
          </div>
        }
      />

      <div className="section-card overflow-x-auto">
        <div className="grid min-w-[620px] grid-cols-[60px_1fr_120px_100px] gap-4 border-b px-5 py-3 text-xs font-semibold subtle-text" style={{ borderColor: "var(--line)" }}>
          <span>Rank</span><span>Person</span><span>Score</span><span>Sessions</span>
        </div>
        {data.map((row: any) => (
          <Link href={`/profile/${row.user?.id}`} key={row.user?.id} className="grid min-w-[620px] grid-cols-[60px_1fr_120px_100px] items-center gap-4 border-b px-5 py-4 last:border-b-0 hover:bg-[var(--surface-subtle)]" style={{ borderColor: "var(--line)" }}>
            <span className="text-sm font-semibold subtle-text">{row.rank}</span>
            <span className="flex items-center gap-3">
              <Avatar name={row.user?.name ?? "User"} size="sm" />
              <span>
                <span className="block text-sm font-semibold">{row.user?.name}</span>
                <span className="mt-0.5 block text-xs subtle-text">{row.user?.country ?? "Global"}{row.user?.university ? ` · ${row.user.university}` : ""}</span>
              </span>
            </span>
            <span className="text-sm font-semibold">{Number(row.score).toFixed(1)}</span>
            <span className="text-sm subtle-text">{row.sessions}</span>
          </Link>
        ))}
        {!data.length && <div className="p-10 text-center text-sm subtle-text">Rankings populate after completed, analyzed sessions.</div>}
      </div>
    </>
  );
}
