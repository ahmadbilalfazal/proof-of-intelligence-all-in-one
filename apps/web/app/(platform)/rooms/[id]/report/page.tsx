"use client";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Metric, PageHeader } from "@/components/ui";
export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const { data: me } = useQuery({ queryKey: ["me-report", id], queryFn: () => api.get<any>("/api/users/me") });
  const report = me?.reports?.find((item: any) => item.room.id === id);
  const metric = me?.metricSnapshots?.find((item: any) => item.roomId === id) ?? me?.metricSnapshots?.[0];
  if (!me) return <div className="text-zinc-600">Loading report…</div>;
  if (!report) return <div className="panel p-8 text-sm text-zinc-600">The report is still processing or is not available for this account.</div>;
  return <><PageHeader eyebrow="AI observer report" title={report.room.title} description={report.summary}/><div className="grid gap-6 xl:grid-cols-[1fr_.8fr]"><div className="space-y-6">{[["Strengths",report.strengths],["Weaknesses",report.weaknesses],["Mistakes",report.mistakes],["Suggestions",report.suggestions],["Improvement plan",report.improvementPlan]].map(([title,items]) => <section className="panel p-6" key={String(title)}><h2 className="font-semibold">{title}</h2><div className="mt-4 space-y-3">{Array.isArray(items) && items.length ? items.map((item: string) => <div key={item} className="rounded-xl border border-white/10 bg-black/20 p-3 text-sm leading-6 text-zinc-500">{item}</div>) : <div className="text-sm text-zinc-700">No material evidence in this category.</div>}</div></section>)}</div><aside className="panel h-fit p-6"><h2 className="font-semibold">Verified session metrics</h2>{metric && <div className="mt-6 space-y-5">{[["Problem solving",metric.problemSolving],["Logical thinking",metric.logicalThinking],["Creativity",metric.creativity],["Leadership",metric.leadership],["Communication",metric.communication],["Consistency",metric.consistency],["Adaptability",metric.adaptability],["Accuracy",metric.accuracy],["Efficiency",metric.efficiency],["Learning speed",metric.learningSpeed],["Pressure handling",metric.pressureHandling]].map(([label,value]) => <Metric key={String(label)} label={String(label)} value={Number(value)}/>)}</div>}<div className="mt-7 border-t border-white/10 pt-5"><div className="text-xs uppercase tracking-[.16em] text-zinc-700">Analysis confidence</div><div className="mt-2 text-3xl font-semibold text-indigo-300">{Number(report.confidence ?? 0).toFixed(0)}%</div></div></aside></div></>;
}
