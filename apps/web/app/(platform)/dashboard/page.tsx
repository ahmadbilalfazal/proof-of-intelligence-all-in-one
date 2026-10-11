"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  MessageSquare,
  Plus,
  Users,
  Video,
} from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Metric, PageHeader, SectionHeader, Status } from "@/components/ui";

const metricLabels: Record<string, string> = {
  problemSolving: "Problem solving",
  logicalThinking: "Logical thinking",
  creativity: "Creativity",
  leadership: "Leadership",
  communication: "Communication",
  consistency: "Consistency",
  adaptability: "Adaptability",
  accuracy: "Accuracy",
  efficiency: "Efficiency",
  learningSpeed: "Learning speed",
  pressureHandling: "Pressure handling",
};

type ScorePoint = { id?: string; overall: number; createdAt?: string };

function ScoreChart({ history }: { history: ScorePoint[] }) {
  if (!history.length) {
    return <div className="py-9 text-center text-xs subtle-text">Your score history starts after your first analyzed room.</div>;
  }

  const values = history.map((point) => Number(point.overall));
  const min = Math.min(...values, 50);
  const max = Math.max(...values, 100);
  const range = Math.max(1, max - min);
  const width = 620;
  const height = 130;
  const pad = 12;
  const points = values.map((value, index) => ({
    x: history.length === 1 ? width / 2 : pad + (index / (history.length - 1)) * (width - pad * 2),
    y: pad + (1 - (value - min) / range) * (height - pad * 2),
  }));
  const path = points.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-32 w-full" role="img" aria-label="Proof score history">
      {[0.25, 0.5, 0.75].map((ratio) => (
        <line
          key={ratio}
          x1={pad}
          x2={width - pad}
          y1={pad + (height - pad * 2) * ratio}
          y2={pad + (height - pad * 2) * ratio}
          stroke="var(--line)"
          strokeWidth="1"
        />
      ))}
      <path d={path} fill="none" stroke="var(--brand)" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((point, index) => (
        <circle
          key={history[index]?.id ?? index}
          cx={point.x}
          cy={point.y}
          r={index === points.length - 1 ? 4 : 2.5}
          fill="var(--surface)"
          stroke="var(--brand)"
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}

export default function Dashboard() {
  const { data: user, isLoading } = useQuery({
    queryKey: ["me"],
    queryFn: () => api.get<any>("/api/users/me"),
  });
  const { data: rooms = [] } = useQuery({
    queryKey: ["rooms", "dashboard"],
    queryFn: () => api.get<any[]>("/api/rooms"),
  });
  const { data: people = [] } = useQuery({
    queryKey: ["people", "dashboard"],
    queryFn: () => api.get<any[]>("/api/users?limit=5"),
  });

  if (isLoading || !user) return <div className="text-sm subtle-text">Loading your home…</div>;

  const latest = user.metricSnapshots?.[0];
  const history = [...(user.metricSnapshots ?? [])].slice(0, 10).reverse() as ScorePoint[];
  const reports = user.reports ?? [];
  const sessions = user.roomParticipants ?? [];
  const canCreateSessions = ["RECRUITER", "COMPANY_ADMIN", "MODERATOR", "ADMIN"].includes(user.role);
  const upcomingRooms = rooms.filter((room: any) => room.status !== "COMPLETED").slice(0, 4);

  return (
    <>
      <PageHeader
        title="Home"
        description="Your profile, work, and professional activity in one place."
        action={
          canCreateSessions ? (
            <Link href="/rooms" className="btn-primary">
              <Plus size={15} /> New session
            </Link>
          ) : undefined
        }
      />

      <div className="three-column-grid">
        <aside className="space-y-4">
          <section className="profile-rail-card">
            <div className="profile-rail-cover" />
            <div className="profile-rail-body">
              <Avatar name={user.name} src={user.avatarUrl} size="lg" />
              <div className="profile-rail-name">{user.name}</div>
              <div className="profile-rail-headline">
                {user.headline || "Add a headline to tell people what you work on."}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {user.identityVerifiedAt && <Badge><CheckCircle2 size={11} /> Verified</Badge>}
                {user.country && <span className="text-[10px] subtle-text">{user.country}</span>}
              </div>
              <div className="profile-rail-stats">
                <div><strong>{Number(user.globalScore ?? 0).toFixed(1)}</strong><span>Proof score</span></div>
                <div><strong>{user._count?.followers ?? 0}</strong><span>Followers</span></div>
              </div>
              <Link href={`/profile/${user.id}`} className="mt-4 flex items-center justify-between text-xs font-semibold link-blue">
                View profile <ChevronRight size={13} />
              </Link>
            </div>
          </section>

          <section className="section-card">
            <div className="section-card-header"><h2>Shortcuts</h2></div>
            {canCreateSessions && (
              <Link href="/rooms" className="list-row">
                <span className="flex items-center gap-2 text-xs"><Video size={15} className="subtle-text" /> Sessions</span>
                <ChevronRight size={14} className="subtle-text" />
              </Link>
            )}
            <Link href="/feed" className="list-row">
              <span className="flex items-center gap-2 text-xs"><MessageSquare size={15} className="subtle-text" /> Network</span>
              <ChevronRight size={14} className="subtle-text" />
            </Link>
            <Link href="/rankings" className="list-row">
              <span className="flex items-center gap-2 text-xs"><Users size={15} className="subtle-text" /> People</span>
              <ChevronRight size={14} className="subtle-text" />
            </Link>
          </section>
        </aside>

        <main className="space-y-4">
          <section className="section-card">
            <SectionHeader
              title="Your performance"
              description="Longitudinal signal from analyzed rooms."
              action={
                <div className="text-right">
                  <div className="text-[10px] font-semibold subtle-text">Current score</div>
                  <div className="text-2xl font-bold tracking-[-0.04em]">{Number(user.globalScore ?? 0).toFixed(1)}</div>
                </div>
              }
            />
            <div className="p-4">
              <ScoreChart history={history} />
            </div>
          </section>

          <section className="section-card">
            <SectionHeader
              title="Latest signals"
              description={latest ? "From your most recent analyzed room." : "Complete a live room to create your first snapshot."}
            />
            {latest ? (
              <div className="grid gap-x-7 gap-y-4 p-4 sm:grid-cols-2">
                {Object.entries(metricLabels).map(([key, label]) => (
                  <Metric key={key} label={label} value={Number(latest[key] ?? 0)} />
                ))}
              </div>
            ) : (
              <div className="p-5 text-sm subtle-text">No performance snapshot yet.</div>
            )}
          </section>

          <section className="section-card">
            <SectionHeader
              title="Recent reports"
              description="Feedback from completed Proof Sessions."
              action={rooms.length ? <Link href="/rooms" className="text-xs link-blue">Your sessions</Link> : undefined}
            />
            {reports.length ? (
              reports.slice(0, 5).map((report: any) => (
                <Link href={`/rooms/${report.room.id}/report`} key={report.id} className="list-row">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{report.room.title}</div>
                    <div className="mt-1 line-clamp-1 text-xs subtle-text">{report.summary}</div>
                  </div>
                  <ChevronRight size={15} className="subtle-text" />
                </Link>
              ))
            ) : (
              <div className="p-5 text-sm subtle-text">Reports will appear here when a completed room has been analyzed.</div>
            )}
          </section>
        </main>

        <aside className="space-y-4">
          {(canCreateSessions || rooms.length > 0) && (
            <section className="section-card">
              <SectionHeader title="Proof Sessions" action={rooms.length ? <Link href="/rooms" className="text-xs link-blue">See all</Link> : undefined} />
              {upcomingRooms.length ? (
                upcomingRooms.map((room: any) => (
                  <Link href={`/rooms/${room.id}`} key={room.id} className="list-row">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">{room.title}</div>
                      <div className="mt-1 text-[10px] subtle-text">{room._count?.participants ?? 0} present</div>
                    </div>
                    <Status tone={room.status === "LIVE" ? "live" : "neutral"}>{room.status}</Status>
                  </Link>
                ))
              ) : (
                <div className="p-4 text-xs subtle-text">No active private sessions.</div>
              )}
            </section>
          )}

          <section className="section-card">
            <SectionHeader title="People to explore" action={<Link href="/rankings" className="text-xs link-blue">Browse</Link>} />
            {people
              .filter((person: any) => person.id !== user.id)
              .slice(0, 4)
              .map((person: any) => (
                <Link href={`/profile/${person.id}`} key={person.id} className="list-row">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={person.name} src={person.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">{person.name}</div>
                      <div className="mt-0.5 truncate text-[10px] subtle-text">{person.headline || person.university || "Proof member"}</div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold">{Number(person.globalScore ?? 0).toFixed(1)}</span>
                </Link>
              ))}
          </section>

          <section className="section-card p-4">
            <div className="text-xs font-semibold">Recent activity</div>
            <div className="mt-3 space-y-3">
              {sessions.slice(0, 4).map((item: any) => (
                <div key={item.id} className="flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{item.room.title}</div>
                    <div className="mt-0.5 text-[10px] subtle-text">{new Date(item.joinedAt).toLocaleDateString()}</div>
                  </div>
                  <Status>{item.room.status}</Status>
                </div>
              ))}
              {!sessions.length && <div className="text-xs subtle-text">No room activity yet.</div>}
            </div>
            <Link href="/challenges" className="mt-4 inline-flex items-center gap-1 text-xs link-blue">
              Find a challenge <ArrowRight size={12} />
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}
