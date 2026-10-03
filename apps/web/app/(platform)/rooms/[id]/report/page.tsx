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

  if (!me) return <div className="text-sm subtle-text">Loading report…</div>;
  if (!report) return <div className="section-card p-8 text-sm subtle-text">The report is still processing or is not available for this account.</div>;

  const groups = [
    ["Strengths", report.strengths],
    ["Weaknesses", report.weaknesses],
    ["Mistakes", report.mistakes],
    ["Suggestions", report.suggestions],
    ["Improvement plan", report.improvementPlan],
  ] as const;

  return (
    <>
      <PageHeader title={report.room.title} description={report.summary} />
      <div className="content-grid">
        <div className="space-y-4">
          {groups.map(([title, items]) => (
            <section className="section-card" key={title}>
              <div className="section-card-header"><h2>{title}</h2></div>
              <div className="p-5">
                {Array.isArray(items) && items.length ? (
                  <ul className="space-y-3 text-sm leading-6">
                    {items.map((item: string) => <li key={item} className="flex gap-3"><span className="subtle-text">•</span><span>{item}</span></li>)}
                  </ul>
                ) : <div className="text-sm subtle-text">No material evidence in this category.</div>}
              </div>
            </section>
          ))}
        </div>
        <aside className="space-y-4">
          <section className="section-card p-5">
            <div className="flex items-end justify-between gap-4">
              <div><div className="text-xs font-semibold subtle-text">Analysis confidence</div><div className="mt-1 text-3xl font-bold">{Number(report.confidence ?? 0).toFixed(0)}%</div></div>
              <div className="text-right text-xs subtle-text">Provider<br/><strong className="text-[var(--ink)]">{report.provider ?? "Evidence engine"}</strong></div>
            </div>
          </section>
          <section className="section-card">
            <div className="section-card-header"><h2>Session metrics</h2></div>
            {metric && (
              <div className="space-y-5 p-5">
                {[
                  ["Problem solving", metric.problemSolving],
                  ["Logical thinking", metric.logicalThinking],
                  ["Creativity", metric.creativity],
                  ["Leadership", metric.leadership],
                  ["Communication", metric.communication],
                  ["Consistency", metric.consistency],
                  ["Adaptability", metric.adaptability],
                  ["Accuracy", metric.accuracy],
                  ["Efficiency", metric.efficiency],
                  ["Learning speed", metric.learningSpeed],
                  ["Pressure handling", metric.pressureHandling],
                ].map(([label, value]) => <Metric key={String(label)} label={String(label)} value={Number(value)} />)}
              </div>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
