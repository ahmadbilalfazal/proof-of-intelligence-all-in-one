import { Suspense } from "react";
import { RoomWorkspace } from "@/components/room-workspace";
export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense fallback={<div className="text-zinc-600">Loading synchronized room…</div>}><RoomWorkspace roomId={id}/></Suspense>;
}
