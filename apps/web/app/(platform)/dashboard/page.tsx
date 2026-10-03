"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, ChevronRight, Video } from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Empty, Metric, PageHeader, Stat } from "@/components/ui";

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
  if (!history.length) return <div className="subtle-text py-8 text-sm">Your score history will appear after your first analyzed room.</div>;
  const values = history.map((point) => Number(point.overall));
  const min = Math.min(...values, 50);
  const max = Math.max(...values, 100);
  const range = Math.max(1, max - min);
  const width = 620;
  const height = 150;
  const pad = 18;
  const points = values.map((value, index) => ({
    x: history.length === 1 ? width / 2 : pad + (index / (history.length - 1)) * (width - pad * 2),
    y: pad + (1 - (value - min) / range) * (height - pad * 2),
    value,
  }));
  const path = points.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-36 w-full" role="img" aria-label="Proof score history">
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line key={ratio} x1={pad} x2={width - pad} y1={pad + (height - pad * 2) * ratio} y2={pad + (height - pad * 2) * ratio} stroke="var(--line)" strokeWidth="1" />
        ))}
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((point, index) => (
          <circle key={history[index]?.id ?? index} cx={point.x} cy={point.y} r={index === points.length - 1 ? 4.5 : 3} fill="var(--surface)" stroke="var(--accent)" strokeWidth="2" />
        ))}
      </svg>
      <div className="flex justify-between text-[11px] subtle-text">
        <span>{history[0]?.createdAt ? new Date(history[0].createdAt).toLocaleDateString() : "First session"}</span>
        <span>Latest</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: user, isLoading } = useQuery({ queryKey: ["me"], queryFn: () => api.get<any>("/api/users/me") });
  if (isLoading || !user) return <div className="subtle-text text-sm">Loading your profile…</div>;

  const latest = user.metricSnapshots?.[0];
  const history = [...(user.metricSnapshots ?? [])].slice(0, 8).reverse() as ScorePoint[];
  const reports = user.reports ?? [];
  const sessions = user.roomParticipants ?? [];

  return (
    <>
      <PageHeader
        title={`Hi, ${user.name.split(" ")[0]}`}
        description="Here’s what has changed across your profile, work, and performance record."
        action={<Link href="/rooms" className="btn-primary">Join a room <Video size={16} /></Link>}
      />

      <div className="content-grid">
        <div className="space-y-5">
          <section className="section-card">
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div className="flex min-w-0 items-center gap-4">
                  <Avatar name={user.name} size="lg" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold">{user.name}</h2>
                      {user.identityVerifiedAt && <Badge><CheckCircle2 size={12} /> Verified</Badge>}
                    </div>
                    <p className="mt-1 text-sm subtle-text">{user.headline ?? "Add a headline to complete your professional profile."}</p>
                    <Link href={`/profile/${user.id}`} className="mt-3 inline-flex items-center gap-1 text-sm link-blue">
                      View profile <ChevronRight size={14} />
                    </Link>
                  </div>
                </div>
                <div className="min-w-[145px] sm:text-right">
                  <div className="text-xs font-semibold subtle-text">Proof score</div>
                  <div className="mt-1 text-4xl font-bold tracking-[-0.04em]">{Number(user.globalScore ?? 0).toFixed(1)}</div>
                  <div className="mt-1 text-xs subtle-text">Across analyzed sessions</div>
                </div>
              </div>
            </div>
            <div className="border-t p-5 sm:p-6" style={{ borderColor: "var(--line)" }}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Score history</h3>
                <span className="text-xs subtle-text">{history.length} observations</span>
              </div>
              <ScoreChart history={history} />
            </div>
          </section>

          <section className="section-card">
            <div className="section-card-header">
              <div>
                <h2>Latest performance signals</h2>
                <p>Your most recent analyzed session.</p>
              </div>
            </div>
            {latest ? (
              <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2 sm:p-6">
                {Object.entries(metricLabels).map(([key, label]) => <Metric key={key} label={label} value={Number(latest[key] ?? 0)} />)}
              </div>
            ) : (
              <div className="p-5"><Empty title="No performance data yet" description="Complete a live room to create your first performance snapshot." /></div>
            )}
          </section>

          <section className="section-card">
            <div className="section-card-header">
              <div>
                <h2>Recent reports</h2>
                <p>Feedback generated from completed sessions.</p>
              </div>
              <Link href="/rooms" className="text-sm link-blue">View rooms</Link>
            </div>
            {reports.length ? reports.slice(0, 5).map((report: any) => (
              <Link href={`/rooms/${report.room.id}/report`} key={report.id} className="list-row hover:bg-[var(--surface-subtle)]">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{report.room.title}</div>
                  <div className="mt-1 line-clamp-1 text-xs subtle-text">{report.summary}</div>
                </div>
                <ChevronRight size={16} className="subtle-text" />
              </Link>
            )) : <div className="p-5 text-sm subtle-text">Reports appear after completed sessions.</div>}
          </section>
        </div>

        <aside className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Sessions" value={reports.length} detail="Analyzed" />
            <Stat label="Badges" value={user.badges?.length ?? 0} detail="Earned" />
            <Stat label="Followers" value={user._count?.followers ?? 0} />
            <Stat label="Following" value={user._count?.following ?? 0} />
          </div>

          <section className="section-card">
            <div className="section-card-header"><h2>Recent activity</h2></div>
            {sessions.length ? sessions.slice(0, 6).map((item: any) => (
              <Link href={`/rooms/${item.room.id}`} key={item.id} className="list-row">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{item.room.title}</div>
                  <div className="mt-1 text-xs subtle-text">{new Date(item.joinedAt).toLocaleDateString()}</div>
                </div>
                <Badge>{item.room.status}</Badge>
              </Link>
            )) : <div className="p-5 text-sm subtle-text">No room activity yet.</div>}
          </section>

          <section className="section-card p-5">
            <h2 className="text-sm font-semibold">Keep building your record</h2>
            <p className="mt-2 text-sm leading-6 subtle-text">Live rooms are where your profile turns work into evidence.</p>
            <Link href="/challenges" className="mt-4 inline-flex items-center gap-1 text-sm link-blue">Explore challenges <ArrowRight size={14} /></Link>
          </section>
        </aside>
      </div>
    </>
  );
}
