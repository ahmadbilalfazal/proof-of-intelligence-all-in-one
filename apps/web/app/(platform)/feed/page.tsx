"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, MessageCircle, Send } from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, PageHeader, SectionHeader } from "@/components/ui";
import { useAuth } from "@/components/auth-provider";

function FeedPost({ item }: { item: any }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [comment, setComment] = useState("");
  const [commentsOpen, setCommentsOpen] = useState(false);
  const saved = Boolean(item.bookmarks?.length);

  const addComment = useMutation({
    mutationFn: () => api.post(`/api/social/posts/${item.id}/comments`, { content: comment }),
    onSuccess: async () => {
      setComment("");
      setCommentsOpen(true);
      await qc.invalidateQueries({ queryKey: ["feed"] });
    },
  });

  const toggleBookmark = useMutation({
    mutationFn: () =>
      saved
        ? api.delete(`/api/social/posts/${item.id}/bookmark`)
        : api.post(`/api/social/posts/${item.id}/bookmark`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["feed"] }),
  });

  function submitComment(event: FormEvent) {
    event.preventDefault();
    if (comment.trim()) addComment.mutate();
  }

  return (
    <article id={item.id} className="section-card">
      <div className="p-4">
        <div className="flex items-start gap-3">
          <Link href={`/profile/${item.author.id}`}>
            <Avatar name={item.author.name} src={item.author.avatarUrl} size="md" />
          </Link>
          <div className="min-w-0 flex-1">
            <Link href={`/profile/${item.author.id}`} className="text-sm font-semibold hover:underline">
              {item.author.name}
            </Link>
            <div className="mt-0.5 truncate text-[11px] subtle-text">
              {item.author.headline || "Proof member"} · {new Date(item.createdAt).toLocaleString()}
            </div>
          </div>
        </div>

        <p className="mt-4 whitespace-pre-wrap text-[14px] leading-6">{item.content}</p>
      </div>

      <div className="flex items-center border-t border-b px-3 py-1" style={{ borderColor: "var(--line)" }}>
        <button
          type="button"
          onClick={() => setCommentsOpen((value) => !value)}
          className="btn-quiet !min-h-8 !px-2.5 !text-xs"
        >
          <MessageCircle size={15} />
          {item._count.comments} comments
        </button>
        <button
          type="button"
          onClick={() => toggleBookmark.mutate()}
          className="btn-quiet !min-h-8 !px-2.5 !text-xs"
          style={saved ? { color: "var(--brand)" } : undefined}
        >
          <Bookmark size={15} fill={saved ? "currentColor" : "none"} />
          {saved ? "Saved" : "Save"}
        </button>
      </div>

      {(commentsOpen || item.comments?.length > 0) && (
        <div className="p-4">
          <div className="space-y-3">
            {item.comments?.map((entry: any) => (
              <div key={entry.id} className="flex gap-2.5">
                <Avatar name={entry.author.name} src={entry.author.avatarUrl} size="xs" />
                <div className="min-w-0 rounded-md bg-[var(--surface-2)] px-3 py-2">
                  <div className="text-[11px] font-semibold">{entry.author.name}</div>
                  <div className="mt-0.5 text-xs leading-5">{entry.content}</div>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={submitComment} className="mt-3 flex items-center gap-2">
            <Avatar name={user?.name ?? "You"} src={user?.avatarUrl} size="xs" />
            <input
              className="input !min-h-9 flex-1 !py-1.5"
              placeholder="Write a comment"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
            <button
              type="submit"
              disabled={!comment.trim() || addComment.isPending}
              className="btn-primary !min-h-9 !px-3"
              aria-label="Post comment"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </article>
  );
}

export default function Feed() {
  const { user: authUser } = useAuth();
  const qc = useQueryClient();
  const [content, setContent] = useState("");
  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: () => api.get<any>("/api/users/me"),
  });
  const { data: data = [] } = useQuery({
    queryKey: ["feed"],
    queryFn: () => api.get<any[]>("/api/social/feed"),
  });
  const { data: people = [] } = useQuery({
    queryKey: ["people", "feed"],
    queryFn: () => api.get<any[]>("/api/users?limit=6"),
  });

  const post = useMutation({
    mutationFn: () => api.post("/api/social/posts", { content }),
    onSuccess: async () => {
      setContent("");
      await qc.invalidateQueries({ queryKey: ["feed"] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (content.trim()) post.mutate();
  }

  return (
    <>
      <PageHeader title="Network" description="Updates, work, and ideas from people you follow." />

      <div className="three-column-grid">
        <aside className="space-y-4">
          <section className="profile-rail-card">
            <div className="profile-rail-cover" />
            <div className="profile-rail-body">
              <Avatar name={me?.name ?? authUser?.name ?? "You"} src={me?.avatarUrl ?? authUser?.avatarUrl} size="lg" />
              <div className="profile-rail-name">{me?.name ?? authUser?.name}</div>
              <div className="profile-rail-headline">{me?.headline || "Build your professional identity through work."}</div>
              <div className="profile-rail-stats">
                <div><strong>{Number(me?.globalScore ?? 0).toFixed(1)}</strong><span>Proof score</span></div>
                <div><strong>{me?._count?.followers ?? 0}</strong><span>Followers</span></div>
              </div>
              {authUser && (
                <Link href={`/profile/${authUser.id}`} className="mt-4 block text-xs link-blue">
                  View your profile
                </Link>
              )}
            </div>
          </section>
        </aside>

        <main className="space-y-3">
          <form onSubmit={submit} className="section-card p-4">
            <div className="flex gap-3">
              <Avatar name={authUser?.name ?? "You"} src={authUser?.avatarUrl} size="md" />
              <div className="min-w-0 flex-1">
                <textarea
                  className="input min-h-24 resize-y !border-0 !bg-[var(--surface-2)] !shadow-none"
                  placeholder="Share an update, result, lesson, or piece of work…"
                  maxLength={5000}
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-[10px] subtle-text">Mention people with @email-prefix</span>
                  <button disabled={!content.trim() || post.isPending} className="btn-primary !min-h-9">
                    <Send size={14} /> Post
                  </button>
                </div>
              </div>
            </div>
          </form>

          {data.length ? (
            data.map((item: any) => <FeedPost key={item.id} item={item} />)
          ) : (
            <section className="section-card p-8 text-center">
              <div className="text-sm font-semibold">Your network is quiet</div>
              <p className="mt-1 text-xs subtle-text">Follow people or publish the first update.</p>
            </section>
          )}
        </main>

        <aside className="space-y-4">
          <section className="section-card">
            <SectionHeader title="People to follow" action={<Link href="/rankings" className="text-xs link-blue">Browse</Link>} />
            {people
              .filter((person: any) => person.id !== authUser?.id)
              .slice(0, 5)
              .map((person: any) => (
                <Link href={`/profile/${person.id}`} key={person.id} className="list-row">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={person.name} src={person.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">{person.name}</div>
                      <div className="mt-0.5 truncate text-[10px] subtle-text">{person.headline || person.university || "Proof member"}</div>
                    </div>
                  </div>
                  <span className="text-[10px] subtle-text">{Number(person.globalScore ?? 0).toFixed(1)}</span>
                </Link>
              ))}
          </section>

          <section className="section-card p-4">
            <div className="text-xs font-semibold">How the feed works</div>
            <p className="mt-2 text-[11px] leading-5 subtle-text">
              Your feed contains posts from you and people you follow. Work evidence stays attached to profiles and rooms rather than being mixed into social posts.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
