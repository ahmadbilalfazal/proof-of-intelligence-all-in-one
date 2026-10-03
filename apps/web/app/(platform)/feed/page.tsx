"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, MessageCircle, Send } from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Empty, PageHeader } from "@/components/ui";
import { useAuth } from "@/components/auth-provider";

export default function Feed() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [content, setContent] = useState("");
  const { data = [] } = useQuery({ queryKey: ["feed"], queryFn: () => api.get<any[]>("/api/social/feed") });
  const post = useMutation({
    mutationFn: () => api.post("/api/social/posts", { content }),
    onSuccess: () => {
      setContent("");
      qc.invalidateQueries({ queryKey: ["feed"] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (content.trim()) post.mutate();
  }

  return (
    <>
      <PageHeader title="Network" description="Updates, ideas, and work from people you follow." />
      <div className="mx-auto max-w-3xl">
        <form onSubmit={submit} className="section-card mb-4 p-4">
          <div className="flex gap-3">
            <Avatar name={user?.name ?? "You"} size="md" />
            <div className="min-w-0 flex-1">
              <textarea
                className="input min-h-24 resize-y border-0 bg-[var(--surface-subtle)] shadow-none focus:shadow-none"
                placeholder="Share something you learned, built, or changed your mind about…"
                maxLength={5000}
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-xs subtle-text">Use @email-prefix to mention someone.</span>
                <button disabled={!content.trim() || post.isPending} className="btn-primary"><Send size={15} /> Post</button>
              </div>
            </div>
          </div>
        </form>

        {data.length ? (
          <div className="space-y-3">
            {data.map((item: any) => (
              <article id={item.id} className="section-card p-5" key={item.id}>
                <div className="flex items-start gap-3">
                  <Link href={`/profile/${item.author.id}`}><Avatar name={item.author.name} size="md" /></Link>
                  <div className="min-w-0">
                    <Link href={`/profile/${item.author.id}`} className="text-sm font-semibold hover:underline">{item.author.name}</Link>
                    <div className="mt-0.5 text-xs subtle-text">
                      {item.author.headline ?? "Proof member"} · {new Date(item.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-[15px] leading-7">{item.content}</p>
                <div className="mt-5 flex items-center gap-5 border-t pt-3 text-xs subtle-text" style={{ borderColor: "var(--line)" }}>
                  <button className="flex items-center gap-2 hover:text-[var(--ink)]"><MessageCircle size={16} /> {item._count.comments}</button>
                  <button onClick={() => api.post(`/api/social/posts/${item.id}/bookmark`).catch(() => undefined)} className="flex items-center gap-2 hover:text-[var(--ink)]"><Bookmark size={16} /> {item._count.bookmarks}</button>
                </div>
                {item.comments?.length > 0 && (
                  <div className="mt-4 space-y-3 border-t pt-4" style={{ borderColor: "var(--line)" }}>
                    {item.comments.map((comment: any) => (
                      <div key={comment.id} className="flex gap-2.5">
                        <Avatar name={comment.author.name} size="sm" />
                        <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-sm">
                          <span className="font-semibold">{comment.author.name}</span>
                          <span className="ml-2">{comment.content}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <Empty title="Your network is quiet" description="Follow people or publish the first update to start your feed." />
        )}
      </div>
    </>
  );
}
