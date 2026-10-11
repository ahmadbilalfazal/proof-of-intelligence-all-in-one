"use client";

import Link from "next/link";
import { FormEvent, Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Plus, Search, Users, Video, X } from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Empty, PageHeader, Status } from "@/components/ui";

function RoomsContent() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { data: rooms = [] } = useQuery({
    queryKey: ["rooms"],
    queryFn: () => api.get<any[]>("/api/rooms"),
  });
  const [open, setOpen] = useState(Boolean(searchParams.get("challenge")));
  const [filter, setFilter] = useState<"ALL" | "LIVE" | "SCHEDULED" | "COMPLETED">("ALL");
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    type: "PUBLIC",
    capacity: 12,
    allowSpectators: true,
    accessCode: "",
    challengeId: searchParams.get("challenge") ?? "",
  });

  const visible = useMemo(() => {
    return rooms.filter((room: any) => {
      if (filter !== "ALL" && room.status !== filter) return false;
      const needle = query.trim().toLowerCase();
      if (!needle) return true;
      return [room.title, room.description, room.host?.name, room.challenge?.title]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    });
  }, [rooms, filter, query]);

  const create = useMutation({
    mutationFn: () =>
      api.post<any>("/api/rooms", {
        ...form,
        capacity: Number(form.capacity),
        challengeId: form.challengeId || undefined,
        accessCode: form.type === "PRIVATE" ? form.accessCode : undefined,
      }),
    onSuccess: async (room) => {
      await queryClient.invalidateQueries({ queryKey: ["rooms"] });
      location.href = `/rooms/${room.id}`;
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <>
      <PageHeader
        title="Rooms"
        description="Live workspaces for collaboration, practice, research, interviews, and structured assessments."
        action={
          <button type="button" onClick={() => setOpen(true)} className="btn-primary">
            <Plus size={15} /> New room
          </button>
        }
      />

      <div className="section-card mb-4">
        <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-md border px-3" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
            <Search size={15} className="subtle-text" />
            <input
              className="min-w-0 flex-1 border-0 bg-transparent text-sm outline-none"
              placeholder="Search rooms"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="flex overflow-x-auto">
            {(["ALL", "LIVE", "SCHEDULED", "COMPLETED"] as const).map((value) => (
              <button
                type="button"
                key={value}
                onClick={() => setFilter(value)}
                className="border-b-2 px-3 py-2 text-xs font-semibold"
                style={{
                  borderColor: filter === value ? "var(--ink)" : "transparent",
                  color: filter === value ? "var(--ink)" : "var(--muted)",
                }}
              >
                {value === "ALL" ? "All" : value[0] + value.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {open && (
        <div className="section-card mb-4">
          <div className="section-card-header">
            <div>
              <h2>Create a room</h2>
              <p>Choose how people enter and what kind of work this room is for.</p>
            </div>
            <button type="button" className="btn-quiet !min-h-8 !px-2" onClick={() => setOpen(false)} aria-label="Close">
              <X size={16} />
            </button>
          </div>
          <form onSubmit={submit} className="p-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="label">Title</label>
                <input
                  className="input"
                  required
                  minLength={3}
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  placeholder="System design review"
                />
              </div>
              <div>
                <label className="label">Room type</label>
                <select
                  className="input"
                  value={form.type}
                  onChange={(event) => setForm({ ...form, type: event.target.value })}
                >
                  {["PUBLIC", "PRIVATE", "INVITE_ONLY", "TOURNAMENT", "COMPANY_ASSESSMENT", "CLASSROOM", "RESEARCH"].map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="label">Description</label>
                <textarea
                  className="input min-h-24 resize-y"
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  placeholder="What are participants working on?"
                />
              </div>
              <div>
                <label className="label">Capacity</label>
                <input
                  className="input"
                  type="number"
                  min={2}
                  max={200}
                  value={form.capacity}
                  onChange={(event) => setForm({ ...form, capacity: Number(event.target.value) })}
                />
              </div>
              {form.type === "PRIVATE" && (
                <div>
                  <label className="label">Access code</label>
                  <input
                    className="input"
                    minLength={6}
                    required
                    value={form.accessCode}
                    onChange={(event) => setForm({ ...form, accessCode: event.target.value })}
                  />
                </div>
              )}
            </div>

            <label className="mt-4 flex items-center gap-2 text-xs subtle-text">
              <input
                type="checkbox"
                checked={form.allowSpectators}
                onChange={(event) => setForm({ ...form, allowSpectators: event.target.checked })}
              />
              Allow spectators
            </label>

            {create.error && <div className="form-error mt-4">{create.error.message}</div>}

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
              <button disabled={create.isPending} className="btn-primary">
                {create.isPending ? "Creating…" : "Create room"}
              </button>
            </div>
          </form>
        </div>
      )}

      {visible.length ? (
        <section className="section-card">
          <div className="hidden grid-cols-[1fr_150px_110px_80px] gap-4 border-b px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[.06em] subtle-text md:grid" style={{ borderColor: "var(--line)" }}>
            <span>Room</span><span>Host</span><span>Status</span><span className="text-right">People</span>
          </div>
          {visible.map((room: any) => (
            <Link
              href={`/rooms/${room.id}`}
              key={room.id}
              className="grid gap-4 border-b p-4 last:border-b-0 hover:bg-[var(--surface-2)] md:grid-cols-[1fr_150px_110px_80px] md:items-center"
              style={{ borderColor: "var(--line)" }}
            >
              <div className="flex min-w-0 items-start gap-3">
                <div
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-md"
                  style={{ background: "var(--surface-2)", color: "var(--muted)" }}
                >
                  {room.type === "PRIVATE" ? <Lock size={16} /> : <Video size={16} />}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-sm font-semibold">{room.title}</h2>
                    {room.challenge && <Badge>{room.challenge.difficulty}</Badge>}
                  </div>
                  <p className="mt-1 line-clamp-1 text-xs subtle-text">{room.description || "Live collaboration room"}</p>
                  <div className="mt-2 text-[10px] subtle-text">{String(room.type).replaceAll("_", " ")}</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Avatar name={room.host.name} src={room.host.avatarUrl} size="xs" />
                <span className="truncate text-xs">{room.host.name}</span>
              </div>

              <Status tone={room.status === "LIVE" ? "live" : room.status === "COMPLETED" ? "success" : "neutral"}>
                {room.status}
              </Status>

              <div className="flex items-center justify-end gap-1.5 text-xs subtle-text">
                <Users size={14} />
                {room._count.participants}/{room.capacity}
              </div>
            </Link>
          ))}
        </section>
      ) : (
        <Empty
          title="No rooms found"
          description="Try another filter or create a new room."
          action={<button onClick={() => setOpen(true)} className="btn-secondary">Create room</button>}
        />
      )}
    </>
  );
}

export default function RoomsPage() {
  return (
    <Suspense fallback={<div className="text-sm subtle-text">Loading rooms…</div>}>
      <RoomsContent />
    </Suspense>
  );
}
