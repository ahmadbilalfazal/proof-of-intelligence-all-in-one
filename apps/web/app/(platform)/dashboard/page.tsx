"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Brain, Clock, MoveUpRight, Signal, Sparkles, TrendingUp, Trophy } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Badge, Empty, Metric, PageHeader, Stat } from "@/components/ui";

const labels: Record<string, string> = {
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

function ScoreHistory({ history }: { history: ScorePoint[] }) {
  if (!history.length) {
    return <div className="text-xs" style={{ color: "var(--muted)" }}>Complete a live session to establish your first observed point.</div>;
  }

  const values = history.map((point) => Number(point.overall));
  const min = Math.min(...values, 55);
  const max = Math.max(...values, 100);
  const range = Math.max(1, max - min);
  const width = 640;
  const height = 132;
  const padX = 22;
  const padY = 18;
  const usableWidth = width - padX * 2;
  const usableHeight = height - padY * 2;
  const coords = values.map((value, index) => ({
    x: history.length === 1 ? width / 2 : padX + (index / (history.length - 1)) * usableWidth,
    y: padY + (1 - (value - min) / range) * usableHeight,
    value,
  }));
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(" ");
  const area = `${line} L ${coords.at(-1)?.x ?? padX} ${height - padY} L ${coords[0]?.x ?? padX} ${height - padY} Z`;
  const trend = values.at(-1)! - values[0]!;

  return <div>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em]" style={{ color: "var(--muted)" }}>
        <span>Verified score trajectory</span>
        <span className="font-mono" style={{ color: trend >= 0 ? "var(--signal)" : "#fb7185" }}>{trend >= 0 ? "+" : ""}{trend.toFixed(1)}</span>
      </div>
      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[.13em]" style={{ color: "var(--muted)" }}>
        <TrendingUp size={12}/>{history.length} observations
      </div>
    </div>
    <div className="rounded-sm border p-3" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-28 w-full overflow-visible" role="img" aria-label="Proof Index score history">
        <defs>
          <linearGradient id="score-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.24"/>
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0"/>
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((ratio) => <line key={ratio} x1={padX} x2={width - padX} y1={padY + usableHeight * ratio} y2={padY + usableHeight * ratio} stroke="var(--line)" strokeWidth="1" strokeDasharray="4 7"/>)}
        <path d={area} fill="url(#score-area)"/>
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
        {coords.map((point, index) => <g key={history[index]?.id ?? index}>
          <circle cx={point.x} cy={point.y} r={index === coords.length - 1 ? 5 : 3.5} fill={index === coords.length - 1 ? "var(--signal)" : "var(--surface)"} stroke={index === coords.length - 1 ? "var(--signal)" : "var(--accent)"} strokeWidth="2"/>
          <text x={point.x} y={Math.max(12, point.y - 10)} textAnchor="middle" fill="var(--text)" fontSize="10" fontFamily="monospace">{point.value.toFixed(1)}</text>
        </g>)}
      </svg>
      <div className="mt-1 flex justify-between font-mono text-[9px] uppercase tracking-[.12em]" style={{ color: "var(--faint)" }}>
        <span>{history[0]?.createdAt ? new Date(history[0].createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "First observation"}</span>
        <span>Latest verified session</span>
      </div>
    </div>
  </div>;
}

export default function Dashboard() {
  const { data: user, isLoading } = useQuery({ queryKey: ["me"], queryFn: () => api.get<any>("/api/users/me") });
  if (isLoading || !user) return <div className="text-sm" style={{ color: "var(--muted)" }}>Reading intelligence record…</div>;

  const latest = user.metricSnapshots?.[0];
  const history = [...(user.metricSnapshots ?? [])].slice(0, 8).reverse() as ScorePoint[];
  const sessions = user.roomParticipants ?? [];

  return <>
    <PageHeader
      eyebrow="Evidence ledger / personal"
      title={`Welcome back, ${user.name.split(" ")[0]}`}
      description="Your record is built from live, replayable evidence—not endorsements or self-reported claims."
      action={<Link href="/rooms" className="btn-primary">Enter live room <Signal size={16}/></Link>}
    />

    <section className="mb-6 grid gap-4 lg:grid-cols-[1.05fr_.95fr]">
      <div className="panel p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-[.18em]" style={{ color: "var(--accent)" }}>Proof index</div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-serif text-5xl font-bold leading-none tracking-[-.05em]">{user.globalScore?.toFixed(1) ?? "—"}</span>
              <span className="text-xs font-bold uppercase tracking-[.14em]" style={{ color: "var(--muted)" }}>/ 100</span>
            </div>
            <p className="mt-3 max-w-xl text-xs leading-5" style={{ color: "var(--muted)" }}>A longitudinal average of verified live-session metrics. It changes only when a completed room produces new observed evidence.</p>
          </div>
          {user.identityVerifiedAt
            ? <Badge className="whitespace-nowrap border-0" style={{ background: "var(--signal)", color: "var(--signal-ink)" } as React.CSSProperties}>Identity verified</Badge>
            : <Badge>Identity pending</Badge>}
        </div>
        <div className="mt-6 border-t pt-5" style={{ borderColor: "var(--line)" }}><ScoreHistory history={history}/></div>
      </div>

      <div className="panel p-6">
        <div className="flex items-center justify-between"><div className="eyebrow mb-0"><span/>Investor demo guide</div><Sparkles size={18} style={{ color: "var(--accent)" }}/></div>
        <h2 className="mt-5 font-serif text-2xl font-bold">What to demonstrate</h2>
        <ol className="mt-5 space-y-4 text-sm">
          <li className="grid grid-cols-[28px_1fr] gap-3"><span className="font-mono text-[10px]" style={{ color: "var(--accent)" }}>01</span><span>Open a completed report and show evidence-backed strengths.</span></li>
          <li className="grid grid-cols-[28px_1fr] gap-3"><span className="font-mono text-[10px]" style={{ color: "var(--accent)" }}>02</span><span>Visit Rankings and compare longitudinal performance.</span></li>
          <li className="grid grid-cols-[28px_1fr] gap-3"><span className="font-mono text-[10px]" style={{ color: "var(--accent)" }}>03</span><span>Use Talent Search, open a profile, and start a direct conversation.</span></li>
        </ol>
        <Link href="/company" className="btn-secondary mt-6 w-full">Open talent evidence <MoveUpRight size={15}/></Link>
      </div>
    </section>

    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label="Global score" value={user.globalScore?.toFixed(1) ?? "—"} detail="Longitudinal average"/>
      <Stat label="Completed sessions" value={user.reports?.length ?? 0} detail="Analyzed room reports"/>
      <Stat label="Evidence badges" value={user.badges?.length ?? 0} detail="Performance achievements"/>
      <Stat label="Network" value={(user._count?.followers ?? 0) + (user._count?.following ?? 0)} detail={`${user._count?.followers ?? 0} followers`}/>
    </div>

    <div className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_.75fr]">
      <section className="panel p-5 sm:p-7">
        <div className="mb-7 flex items-center justify-between"><div><h2 className="font-serif text-xl font-bold">Intelligence signal map</h2><p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>Most recent verified metric snapshot</p></div><Brain style={{ color: "var(--accent)" }} size={20}/></div>
        {latest ? <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{Object.entries(labels).map(([key, label]) => <Metric key={key} label={label} value={Number(latest[key] ?? 0)}/>)}</div> : <Empty title="No intelligence metrics yet" description="Complete a live room and the AI observer will generate your first evidence-grounded baseline."/>}
      </section>
      <section className="panel p-5 sm:p-7">
        <div className="mb-5 flex items-center justify-between"><div><h2 className="font-serif text-xl font-bold">Recent analyses</h2><p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>Session evidence and growth direction</p></div><Trophy style={{ color: "var(--accent)" }} size={19}/></div>
        <div className="space-y-3">{user.reports?.length ? user.reports.map((report: any, index: number) => <Link href={`/rooms/${report.room.id}/report`} key={report.id} className="group block border p-4 transition" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}><div className="flex items-start gap-3"><span className="font-mono text-[9px]" style={{ color: "var(--accent)" }}>{String(index + 1).padStart(2, "0")}</span><div className="flex-1"><div className="text-sm font-bold">{report.room.title}</div><div className="mt-2 line-clamp-2 text-xs leading-5" style={{ color: "var(--muted)" }}>{report.summary}</div></div><ArrowUpRight size={14} style={{ color: "var(--muted)" }}/></div></Link>) : <div className="py-10 text-center text-sm" style={{ color: "var(--muted)" }}>Reports appear after completed sessions.</div>}</div>
      </section>
    </div>

    <section className="panel mt-6 p-5 sm:p-7">
      <div className="mb-5 flex items-center justify-between"><div><h2 className="font-serif text-xl font-bold">Evidence history</h2><p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>Participation, replay, and report access</p></div><Clock style={{ color: "var(--muted)" }} size={18}/></div>
      {sessions.length ? <div className="divide-y" style={{ borderColor: "var(--line)" }}>{sessions.map((item: any, index: number) => <Link href={`/rooms/${item.room.id}`} key={item.id} className="grid grid-cols-[30px_1fr_auto] items-center gap-4 py-4 first:pt-0 last:pb-0"><span className="font-mono text-[9px]" style={{ color: "var(--faint)" }}>{String(index + 1).padStart(2, "0")}</span><div><div className="text-sm font-bold">{item.room.title}</div><div className="mt-1 text-xs" style={{ color: "var(--muted)" }}>Joined {new Date(item.joinedAt).toLocaleDateString()}</div></div><Badge>{item.room.status}</Badge></Link>)}</div> : <div className="text-sm" style={{ color: "var(--muted)" }}>No room history yet.</div>}
    </section>
  </>;
}
