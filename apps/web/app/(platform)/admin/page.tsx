"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Badge, PageHeader, Stat } from "@/components/ui";

export default function Admin() {
  const { data } = useQuery({ queryKey: ["admin-analytics"], queryFn: () => api.get<any>("/api/admin/analytics") });
  const { data: users = [] } = useQuery({ queryKey: ["admin-users"], queryFn: () => api.get<any[]>("/api/admin/users") });

  return (
    <>
      <PageHeader title="Admin" description="Platform health, users, verification, costs, and governance." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Users" value={data?.users ?? "—"} />
        <Stat label="Rooms" value={data?.rooms ?? "—"} />
        <Stat label="Reports" value={data?.reports ?? "—"} />
        <Stat label="Pending verification" value={data?.pendingVerifications ?? "—"} />
      </div>

      <div className="mt-5 section-card overflow-x-auto">
        <div className="section-card-header"><h2>Recent users</h2></div>
        <div className="grid min-w-[720px] grid-cols-[1fr_1.2fr_120px_100px] gap-4 border-b px-5 py-3 text-xs font-semibold subtle-text" style={{ borderColor: "var(--line)" }}>
          <span>Name</span><span>Email</span><span>Role</span><span className="text-right">Score</span>
        </div>
        {users.map((user: any) => (
          <div key={user.id} className="grid min-w-[720px] grid-cols-[1fr_1.2fr_120px_100px] items-center gap-4 border-b px-5 py-4 text-sm last:border-b-0" style={{ borderColor: "var(--line)" }}>
            <span className="font-semibold">{user.name}</span>
            <span className="truncate subtle-text">{user.email}</span>
            <span><Badge>{user.role}</Badge></span>
            <span className="text-right font-semibold">{Number(user.globalScore).toFixed(1)}</span>
          </div>
        ))}
      </div>
    </>
  );
}
