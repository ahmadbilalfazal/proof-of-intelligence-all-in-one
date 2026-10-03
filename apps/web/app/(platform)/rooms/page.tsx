"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Plus, Users, Video } from "lucide-react";
import { api } from "@/lib/api";
import { Avatar, Badge, Empty, PageHeader } from "@/components/ui";

export default function Rooms() {
  const queryClient = useQueryClient();
  const { data: rooms = [] } = useQuery({ queryKey: ["rooms"], queryFn: () => api.get<any[]>("/api/rooms") });
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "LIVE" | "SCHEDULED" | "COMPLETED">("ALL");
  const [form, setForm] = useState({ title: "", description: "", type: "PUBLIC", capacity: 12, allowSpectators: true, accessCode: "" });

  const visible = useMemo(() => filter === "ALL" ? rooms : rooms.filter((room) => room.status === filter), [rooms, filter]);
  const create = useMutation({
    mutationFn: () => api.post<any>("/api/rooms", { ...form, capacity: Number(form.capacity), accessCode: form.type === "PRIVATE" ? form.accessCode : undefined }),
    onSuccess: (room) => {
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
      setOpen(false);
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
        description="Join live work sessions, collaborate with other people, and build evidence through real activity."
        action={<button onClick={() => setOpen((value) => !value)} className="btn-primary"><Plus size={16} /> Create room</button>}
      />

      {open && (
        <form onSubmit={submit} className="section-card mb-5 p-5">
          <div className="mb-5">
            <h2 className="text-base font-semibold">Create a room</h2>
            <p className="mt-1 text-sm subtle-text">Set up a live workspace for practice, research, assessment, or collaboration.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Room title</label>
              <input className="input" required minLength={3} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <label className="label">Room type</label>
              <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {["PUBLIC", "PRIVATE", "INVITE_ONLY", "TOURNAMENT", "COMPANY_ASSESSMENT", "CLASSROOM", "RESEARCH"].map((type) => <option key={type}>{type}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Description</label>
              <textarea className="input min-h-24 resize-y" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <label className="label">Participant capacity</label>
              <input className="input" type="number" min={2} max={200} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} />
            </div>
            {form.type === "PRIVATE" && (
              <div>
                <label className="label">Access code</label>
                <input className="input" minLength={6} required value={form.accessCode} onChange={(e) => setForm({ ...form, accessCode: e.target.value })} />
              </div>
            )}
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm subtle-text">
            <input type="checkbox" checked={form.allowSpectators} onChange={(e) => setForm({ ...form, allowSpectators: e.target.checked })} />
            Allow spectators
          </label>
          {create.error && <div className="form-error mt-4">{create.error.message}</div>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
            <button disabled={create.isPending} className="btn-primary">Create room</button>
          </div>
        </form>
      )}

      <div className="mb-5 flex gap-1 border-b" style={{ borderColor: "var(--line)" }}>
        {(["ALL", "LIVE", "SCHEDULED", "COMPLETED"] as const).map((value) => (
          <button
            type="button"
            key={value}
            onClick={() => setFilter(value)}
            className="px-4 py-3 text-sm font-semibold"
            style={filter === value ? { color: "var(--ink)", borderBottom: "2px solid var(--ink)" } : { color: "var(--muted)" }}
          >
            {value === "ALL" ? "All rooms" : value[0] + value.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {visible.length ? (
        <div className="section-card">
          {visible.map((room) => (
            <Link href={`/rooms/${room.id}`} key={room.id} className="grid gap-4 border-b p-5 transition hover:bg-[var(--surface-subtle)] last:border-b-0 md:grid-cols-[1fr_auto] md:items-center" style={{ borderColor: "var(--line)" }}>
              <div className="flex min-w-0 gap-4">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                  {room.type === "PRIVATE" ? <Lock size={18} /> : <Video size={18} />}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-sm font-semibold">{room.title}</h2>
                    <Badge>{room.status}</Badge>
                    <Badge>{String(room.type).replaceAll("_", " ")}</Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm subtle-text">{room.description || "Live collaboration room"}</p>
                  <div className="mt-3 flex items-center gap-2 text-xs subtle-text">
                    <Avatar name={room.host.name} size="sm" />
                    <span>Hosted by {room.host.name}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm subtle-text md:justify-end">
                <Users size={15} />
                <span>{room._count.participants}/{room.capacity}</span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Empty title="No rooms here yet" description="Create a room or switch the filter to find another session." />
      )}
    </>
  );
}
