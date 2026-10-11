"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api";
import { Metric, PageHeader, SectionHeader, Status } from "@/components/ui";

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const { data: me } = useQuery({
    queryKey: ["me-report", id],
    queryFn: () => api.get<any>("/api/users/me"),
  });

  const report = me?.reports?.find((item: any) => item.room.id === id);
  const metric = me?.metricSnapshots?.find((item: any) => item.roomId === id) ?? me?.metricSnapshots?.[0];

  if (!me) return <div className="text-sm subtle-text">Loading report…</div>;

  if (!report) {
    return (
      <>
        <PageHeader title="Session report" description="The analysis for this room is not available yet." />
        <section className="section-card p-8 text-center">
          <div className="text-sm font-semibold">Report processing</div>
          <p className="mt-2 text-xs subtle-text">
            If the room just ended, the worker may still be analyzing the session.
          </p>
          <Link href={`/rooms/${id}`} className="mt-4 inline-flex items-center gap-1 text-xs link-blue">
            <ArrowLeft size={12} /> Back to room
          </Link>
        </section>
      </>
    );
  }

  const groups = [
    ["Strengths", report.strengths],
    ["Areas to improve", report.weaknesses],
    ["Mistakes and corrections", report.mistakes],
    ["Suggestions", report.suggestions],
    ["Improvement plan", report.improvementPlan],
  ] as const;

  return (
    <>
      <div className="mb-3">
        <Link href={`/rooms/${id}`} className="inline-flex items-center gap-1 text-xs subtle-text hover:text-[var(--ink)]">
          <ArrowLeft size={12} /> Room
        </Link>
      </div>

      <PageHeader
        eyebrow="Performance report"
        title={report.room.title}
        description={report.summary}
        action={<Status tone="success"><CheckCircle2 size={11} /> Analysis complete</Status>}
      />

      <div className="two-column-main">
        <main className="space-y-4">
          {groups.map(([title, items]) => (
            <section className="section-card" key={title}>
              <SectionHeader title={title} />
              <div className="p-4">
                {Array.isArray(items) && items.length ? (
                  <ul className="space-y-3 text-sm leading-6">
                    {items.map((item: string) => (
                      <li key={item} className="grid grid-cols-[10px_1fr] gap-2">
                        <span className="subtle-text">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-xs subtle-text">No material evidence in this category.</div>
                )}
              </div>
            </section>
          ))}
        </main>

        <aside className="space-y-4">
          <section className="section-card">
            <div className="p-4">
              <div className="text-[10px] font-semibold uppercase tracking-[.07em] subtle-text">Analysis confidence</div>
              <div className="mt-1 text-3xl font-bold tracking-[-0.04em]">{Number(report.confidence ?? 0).toFixed(0)}%</div>
              <div className="mt-1 text-[10px] subtle-text">{report.provider || "Evidence engine"}</div>
            </div>
          </section>

          <section className="section-card">
            <SectionHeader title="Session metrics" />
            {metric ? (
              <div className="space-y-4 p-4">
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
                ].map(([label, value]) => (
                  <Metric key={String(label)} label={String(label)} value={Number(value)} />
                ))}
              </div>
            ) : (
              <div className="p-4 text-xs subtle-text">No metric snapshot is attached to this report.</div>
            )}
          </section>

          <section className="section-card p-4">
            <div className="text-xs font-semibold">What this report is</div>
            <p className="mt-2 text-[11px] leading-5 subtle-text">
              A summary of observable evidence from this room. It should be read with the room context and work history, not as a standalone intelligence test.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
