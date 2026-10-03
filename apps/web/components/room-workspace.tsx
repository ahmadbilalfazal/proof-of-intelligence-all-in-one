"use client";

import Editor from "@monaco-editor/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  CircleStop,
  Code2,
  FileText,
  Maximize2,
  Mic,
  MicOff,
  MonitorUp,
  Palette,
  Play,
  Radio,
  Send,
  Users,
  Video,
  VideoOff,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { FormEvent, PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { useAuth } from "./auth-provider";
import { Badge, PageHeader } from "./ui";
import { api, getAccessToken } from "@/lib/api";
import { cn } from "@/lib/cn";

type Room = {
  id: string;
  title: string;
  description: string;
  type: string;
  status: string;
  capacity: number;
  allowSpectators: boolean;
  host: { id: string; name: string };
  participants: Array<{ role: string; recordingConsent: boolean; user: { id: string; name: string; avatarUrl: string | null } }>;
};
type Chat = { id: string; userId: string; name: string; text: string; at: string };
type DrawPath = { id: string; userId: string; points: Array<[number, number]> };
type ExecuteResult = { exitCode: number; stdout: string; stderr: string; durationMs: number; timedOut: boolean };

const starters: Record<string, { filename: string; value: string }> = {
  javascript: { filename: "main.js", value: 'function solve(input) {\n  return input.trim();\n}\n\nconsole.log(solve("reason clearly"));\n' },
  typescript: { filename: "main.ts", value: 'function solve(input: string): string {\n  return input.trim();\n}\n\nconsole.log(solve("reason clearly"));\n' },
  python: { filename: "main.py", value: 'def solve(value: str) -> str:\n    return value.strip()\n\nprint(solve("reason clearly"))\n' },
  go: { filename: "main.go", value: 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("reason clearly")\n}\n' },
  rust: { filename: "main.rs", value: 'fn main() {\n    println!("reason clearly");\n}\n' },
  java: { filename: "Main.java", value: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("reason clearly");\n  }\n}\n' },
  cpp: { filename: "main.cpp", value: '#include <iostream>\n\nint main() {\n  std::cout << "reason clearly" << std::endl;\n  return 0;\n}\n' },
};

function emitWithAck(socket: Socket, event: string, payload: unknown): Promise<any> {
  return new Promise((resolve, reject) => {
    socket.timeout(8000).emit(event, payload, (error: Error | null, response: any) => {
      if (error) return reject(error);
      if (!response?.ok) return reject(new Error(response?.error ?? "Real-time operation failed"));
      resolve(response.data);
    });
  });
}

function browserSocketUrl() {
  if (typeof window === "undefined") return process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:4000";
  return process.env.NEXT_PUBLIC_SOCKET_URL ?? `${window.location.protocol}//${window.location.hostname}:4000`;
}

function useMedia(socket: Socket, roomId: string, userId: string) {
  const localVideo = useRef<HTMLVideoElement>(null);
  const localStream = useRef<MediaStream | null>(null);
  const peers = useRef(new Map<string, RTCPeerConnection>());
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(false);

  const ensurePeer = useCallback(
    (targetUserId: string) => {
      const existing = peers.current.get(targetUserId);
      if (existing) return existing;
      const peer = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      localStream.current?.getTracks().forEach((track) => peer.addTrack(track, localStream.current!));
      peer.onicecandidate = (event) => {
        if (event.candidate) socket.emit("media:signal", { roomId, targetUserId, candidate: event.candidate });
      };
      peer.ontrack = (event) => {
        const stream = event.streams[0] ?? new MediaStream([event.track]);
        setRemoteStreams((current) => ({ ...current, [targetUserId]: stream }));
      };
      peer.onconnectionstatechange = () => {
        if (["failed", "closed", "disconnected"].includes(peer.connectionState)) {
          peers.current.delete(targetUserId);
          setRemoteStreams((current) => {
            const copy = { ...current };
            delete copy[targetUserId];
            return copy;
          });
        }
      };
      peers.current.set(targetUserId, peer);
      return peer;
    },
    [roomId, socket],
  );

  const createOffer = useCallback(
    async (targetUserId: string) => {
      if (!localStream.current || targetUserId === userId) return;
      const peer = ensurePeer(targetUserId);
      if (peer.signalingState !== "stable") return;
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      socket.emit("media:signal", { roomId, targetUserId, description: peer.localDescription });
    },
    [ensurePeer, roomId, socket, userId],
  );

  useEffect(() => {
    const onSignal = async (signal: { roomId: string; fromUserId: string; description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }) => {
      if (signal.roomId !== roomId || signal.fromUserId === userId) return;
      const peer = ensurePeer(signal.fromUserId);
      if (signal.description) {
        await peer.setRemoteDescription(signal.description);
        if (signal.description.type === "offer") {
          const answer = await peer.createAnswer();
          await peer.setLocalDescription(answer);
          socket.emit("media:signal", { roomId, targetUserId: signal.fromUserId, description: peer.localDescription });
        }
      }
      if (signal.candidate) await peer.addIceCandidate(signal.candidate).catch(() => undefined);
    };
    const onPresence = (presence: { user: { id: string }; online: boolean }) => {
      if (presence.online && presence.user.id !== userId && userId.localeCompare(presence.user.id) < 0) void createOffer(presence.user.id);
    };
    socket.on("media:signal", onSignal);
    socket.on("presence:update", onPresence);
    const peerMap = peers.current;
    return () => {
      socket.off("media:signal", onSignal);
      socket.off("presence:update", onPresence);
      peerMap.forEach((peer) => peer.close());
      peerMap.clear();
      localStream.current?.getTracks().forEach((track) => track.stop());
    };
  }, [createOffer, ensurePeer, roomId, socket, userId]);

  async function startCamera() {
    if (!localStream.current) {
      localStream.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (localVideo.current) localVideo.current.srcObject = localStream.current;
      setCameraOn(true);
      setMicOn(true);
    } else {
      localStream.current.getVideoTracks().forEach((track) => (track.enabled = true));
      setCameraOn(true);
    }
  }
  function toggleCamera() {
    if (!localStream.current) return void startCamera();
    const enabled = !cameraOn;
    localStream.current.getVideoTracks().forEach((track) => (track.enabled = enabled));
    setCameraOn(enabled);
  }
  function toggleMic() {
    if (!localStream.current) return void startCamera();
    const enabled = !micOn;
    localStream.current.getAudioTracks().forEach((track) => (track.enabled = enabled));
    setMicOn(enabled);
  }
  async function shareScreen() {
    const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    const screenTrack = display.getVideoTracks()[0];
    if (!screenTrack) return;
    for (const peer of peers.current.values()) {
      const sender = peer.getSenders().find((item) => item.track?.kind === "video");
      await sender?.replaceTrack(screenTrack);
    }
    screenTrack.onended = async () => {
      const cameraTrack = localStream.current?.getVideoTracks()[0] ?? null;
      for (const peer of peers.current.values()) {
        const sender = peer.getSenders().find((item) => item.track?.kind === "video");
        await sender?.replaceTrack(cameraTrack);
      }
    };
  }
  return { localVideo, remoteStreams, cameraOn, micOn, startCamera, toggleCamera, toggleMic, shareScreen };
}

export function RoomWorkspace({ roomId }: { roomId: string }) {
  const { user } = useAuth();
  const search = useSearchParams();
  const queryClient = useQueryClient();
  const { data: room, refetch } = useQuery({ queryKey: ["room", roomId], queryFn: () => api.get<Room>(`/api/rooms/${roomId}`) });
  const socket = useMemo(() => io(browserSocketUrl(), { autoConnect: false, auth: { token: getAccessToken() }, transports: ["websocket", "polling"] }), []);
  const [joined, setJoined] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [socketReady, setSocketReady] = useState(false);
  const [socketError, setSocketError] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [asSpectator, setAsSpectator] = useState(false);
  const [active, setActive] = useState<"code" | "notes" | "whiteboard">("code");
  const [language, setLanguage] = useState("typescript");
  const [code, setCode] = useState(starters.typescript.value);
  const [notes, setNotes] = useState("");
  const [chat, setChat] = useState<Chat[]>([]);
  const [message, setMessage] = useState("");
  const [presence, setPresence] = useState<Record<string, { name: string; online: boolean }>>({});
  const [paths, setPaths] = useState<DrawPath[]>([]);
  const drawing = useRef<DrawPath | null>(null);
  const [run, setRun] = useState<ExecuteResult | null>(null);
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(30 * 60);
  const media = useMedia(socket, roomId, user?.id ?? "");

  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (room && user && room.participants.some((participant) => participant.user.id === user.id)) setJoined(true);
  }, [room, user]);

  useEffect(() => {
    if (!user || !joined) return;
    socket.auth = { token: getAccessToken() };
    const onConnect = () => {
      setSocketReady(true);
      setSocketError("");
      void emitWithAck(socket, "room:join", { roomId }).catch((error) => {
        setSocketReady(false);
        setSocketError(error.message);
      });
    };
    const onConnectError = (error: Error) => {
      setSocketReady(false);
      setSocketError(error.message || "Unable to connect to the live room channel");
    };
    const onDisconnect = () => setSocketReady(false);
    const onPresence = (item: any) => setPresence((current) => ({ ...current, [item.user.id]: { name: item.user.name, online: item.online } }));
    const onRoomEvent = (event: any) => {
      if (event.roomId !== roomId) return;
      if (event.type === "CHAT") setChat((current) => [...current, { id: event.id, userId: event.userId, name: event.user.name, text: String(event.payload.text), at: event.createdAt }]);
      if (event.type === "CODE_UPDATE" && event.userId !== user.id) {
        if (typeof event.payload.content === "string") setCode(event.payload.content);
        if (typeof event.payload.language === "string") setLanguage(event.payload.language);
      }
      if (event.type === "NOTES_UPDATE" && event.userId !== user.id && typeof event.payload.content === "string") setNotes(event.payload.content);
      if (event.type === "WHITEBOARD" && event.payload.clear) setPaths([]);
      if (event.type === "WHITEBOARD" && event.payload.path) setPaths((current) => current.some((path) => path.id === event.payload.path.id) ? current : [...current, event.payload.path]);
      if (event.type === "TIMER" && typeof event.payload.seconds === "number") setSeconds(event.payload.seconds);
    };
    socket.on("connect", onConnect);
    socket.on("connect_error", onConnectError);
    socket.on("disconnect", onDisconnect);
    socket.on("presence:update", onPresence);
    socket.on("room:event", onRoomEvent);
    socket.connect();
    return () => {
      socket.off("connect", onConnect);
      socket.off("connect_error", onConnectError);
      socket.off("disconnect", onDisconnect);
      socket.off("presence:update", onPresence);
      socket.off("room:event", onRoomEvent);
      socket.disconnect();
      setSocketReady(false);
    };
  }, [joined, roomId, socket, user]);

  async function join() {
    setJoinError("");
    try {
      await api.post(`/api/rooms/${roomId}/join`, { accessCode: accessCode || undefined, inviteToken: search.get("invite") ?? undefined, asSpectator });
      setJoined(true);
      await refetch();
    } catch (error) {
      setJoinError(error instanceof Error ? error.message : "Unable to join room");
    }
  }

  const sendEvent = useCallback(async (type: string, payload: Record<string, unknown>) => {
    if (!socket.connected) throw new Error("The real-time connection is not ready");
    return emitWithAck(socket, "room:event", { roomId, operationId: crypto.randomUUID(), type, payload });
  }, [roomId, socket]);

  async function sendChat(event: FormEvent) {
    event.preventDefault();
    const text = message.trim();
    if (!text || !user) return;
    if (!socketReady) {
      setSocketError("The live channel is reconnecting. Your message has not been sent yet.");
      return;
    }
    try {
      await sendEvent("CHAT", { text });
      setChat((current) => [...current, { id: crypto.randomUUID(), userId: user.id, name: user.name, text, at: new Date().toISOString() }]);
      setMessage("");
      setSocketError("");
    } catch (error) {
      setSocketError(error instanceof Error ? error.message : "Message could not be sent");
    }
  }

  async function execute() {
    setRunning(true);
    setRun(null);
    try {
      const starter = starters[language];
      const result = await api.post<ExecuteResult>("/api/code/execute", { roomId, language, files: [{ path: starter.filename, content: code }], stdin: "" });
      setRun(result);
      await sendEvent("CODE_UPDATE", { content: code, language, execution: { exitCode: result.exitCode, durationMs: result.durationMs } });
    } catch (error) {
      setRun({ exitCode: 1, stdout: "", stderr: error instanceof Error ? error.message : "Execution failed", durationMs: 0, timedOut: false });
    } finally {
      setRunning(false);
    }
  }

  function startPath(event: PointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    drawing.current = { id: crypto.randomUUID(), userId: user?.id ?? "", points: [[event.clientX - bounds.left, event.clientY - bounds.top]] };
    setPaths((current) => [...current, drawing.current!]);
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function movePath(event: PointerEvent<SVGSVGElement>) {
    if (!drawing.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    drawing.current.points.push([event.clientX - bounds.left, event.clientY - bounds.top]);
    setPaths((current) => current.map((path) => path.id === drawing.current?.id ? { ...drawing.current! } : path));
  }
  function endPath() {
    const path = drawing.current;
    drawing.current = null;
    if (path) void sendEvent("WHITEBOARD", { path });
  }

  async function setRoomStatus(action: "start" | "end") {
    try {
      await api.post(`/api/rooms/${roomId}/${action}`);
      await refetch();
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
    } catch (error) {
      setJoinError(error instanceof Error ? error.message : "Room status could not be changed");
    }
  }

  async function toggleRecordingConsent() {
    const current = room?.participants.find((participant) => participant.user.id === user?.id)?.recordingConsent ?? false;
    await api.post(`/api/rooms/${roomId}/consent`, { consent: !current });
    await refetch();
  }

  if (!room || !user) return <div className="text-zinc-600">Loading synchronized room…</div>;
  if (!joined) return <><PageHeader eyebrow={room.type.replaceAll("_", " ")} title={room.title} description={room.description || "A synchronized room for live reasoning and collaborative evidence."}/><div className="mx-auto max-w-lg panel p-6"><div className="flex items-center justify-between"><div><div className="font-semibold">Join live workspace</div><div className="mt-1 text-xs text-zinc-600">Hosted by {room.host.name} • {room.participants.length}/{room.capacity} present</div></div><Badge>{room.status}</Badge></div>{room.type === "PRIVATE" && <div className="mt-6"><label className="label">Access code</label><input className="input" type="password" value={accessCode} onChange={(event) => setAccessCode(event.target.value)}/></div>}<label className="mt-5 flex items-center gap-3 text-sm text-zinc-400"><input type="checkbox" checked={asSpectator} onChange={(event) => setAsSpectator(event.target.checked)}/>Join as spectator</label>{joinError && <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{joinError}</div>}<button onClick={join} className="btn-primary mt-6 w-full">Enter synchronized room</button></div></>;

  const timer = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const workspaceTabs: Array<{ value: typeof active; Icon: LucideIcon; label: string }> = [
    { value: "code", Icon: Code2, label: "Code" },
    { value: "notes", Icon: FileText, label: "Notes" },
    { value: "whiteboard", Icon: Palette, label: "Whiteboard" },
  ];
  return <div className="room-instrument -m-4 min-h-[calc(100dvh-5rem)] overflow-hidden bg-[#07080b] sm:-m-7 lg:-m-10 lg:h-screen lg:min-h-0">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-3"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-500/15 text-indigo-400"><Radio size={17}/></div><div className="min-w-0"><div className="truncate text-sm font-semibold">{room.title}</div><div className="text-[11px] text-zinc-600">{room.type.replaceAll("_", " ")} • {room.status}</div></div></div>
      <div className="flex flex-wrap items-center gap-2"><div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-sm text-zinc-300">{timer}</div>{room.host.id === user.id && <><button onClick={() => { setSeconds(30 * 60); void sendEvent("TIMER", { seconds: 30 * 60 }); }} className="btn-secondary px-3"><CircleStop size={15}/></button>{room.status === "SCHEDULED" && <button onClick={() => void setRoomStatus("start")} className="btn-primary px-3">Start</button>}{room.status === "LIVE" && <button onClick={() => void setRoomStatus("end")} className="btn-secondary px-3 text-red-300">End</button>}</>}<button onClick={() => void toggleRecordingConsent()} className={cn("btn-secondary px-3 text-xs", room.participants.find((participant) => participant.user.id === user.id)?.recordingConsent && "text-emerald-300")}>Record consent</button><button onClick={() => void media.toggleMic()} className={cn("btn-secondary px-3", media.micOn && "text-emerald-300")}>{media.micOn ? <Mic size={16}/> : <MicOff size={16}/>}</button><button onClick={() => void media.toggleCamera()} className={cn("btn-secondary px-3", media.cameraOn && "text-emerald-300")}>{media.cameraOn ? <Video size={16}/> : <VideoOff size={16}/>}</button><button onClick={() => void media.shareScreen()} className="btn-secondary px-3"><MonitorUp size={16}/></button></div>
    </header>
    <div className="grid min-h-0 xl:h-[calc(100%-65px)] xl:grid-cols-[minmax(0,1fr)_340px] xl:overflow-hidden">
      <main className="min-h-0 min-w-0 border-r border-white/10 xl:overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-3 py-2"><div className="flex gap-1">{workspaceTabs.map(({ value, Icon, label }) => <button key={String(value)} onClick={() => setActive(value)} className={cn("flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-zinc-600 hover:text-white",active === value && "bg-white/[.07] text-white")}><Icon size={14}/>{label}</button>)}</div><button className="rounded-lg p-2 text-zinc-600 hover:bg-white/5 hover:text-white"><Maximize2 size={15}/></button></div>
        {active === "code" && <div className="grid h-[720px] min-h-0 grid-rows-[minmax(0,1fr)_180px] xl:h-[calc(100%-49px)]"><div className="min-h-0 overflow-hidden"><div className="flex items-center justify-between border-b border-white/10 bg-black/20 px-3 py-2"><select className="rounded-lg border border-white/10 bg-black/30 px-3 py-1.5 text-xs outline-none" value={language} onChange={(event) => { const next = event.target.value; setLanguage(next); setCode(starters[next].value); void sendEvent("CODE_UPDATE", { content: starters[next].value, language: next }); }}>{Object.keys(starters).map((item) => <option key={item}>{item}</option>)}</select><button onClick={execute} disabled={running} className="btn-primary px-3 py-1.5"><Play size={14}/>{running ? "Running" : "Run"}</button></div><Editor height="calc(100% - 47px)" language={language === "cpp" ? "cpp" : language} theme="vs-dark" value={code} onChange={(value) => { const next = value ?? ""; setCode(next); void sendEvent("CODE_UPDATE", { content: next, language }).catch(() => undefined); }} options={{ minimap: { enabled: false }, fontSize: 14, wordWrap: "on", padding: { top: 18 }, automaticLayout: true, scrollBeyondLastLine: false }}/></div><div className="border-t border-white/10 bg-black/30 p-4 font-mono text-xs"><div className="mb-3 flex items-center justify-between text-[10px] uppercase tracking-[.16em] text-zinc-700"><span>Execution output</span>{run && <span>{run.durationMs}ms • exit {run.exitCode}</span>}</div><pre className="max-h-40 overflow-auto whitespace-pre-wrap text-zinc-400">{run ? `${run.stdout}${run.stderr ? `\n${run.stderr}` : ""}` : "Run code to produce sandboxed execution evidence."}</pre></div></div>}
        {active === "notes" && <textarea className="h-[680px] w-full resize-none xl:h-[calc(100%-49px)] bg-transparent p-7 text-sm leading-7 text-zinc-300 outline-none placeholder:text-zinc-700" placeholder="Capture assumptions, decisions, hypotheses, equations, and explanations…" value={notes} onChange={(event) => { setNotes(event.target.value); void sendEvent("NOTES_UPDATE", { content: event.target.value }).catch(() => undefined); }}/>} 
        {active === "whiteboard" && <div className="relative h-[680px] overflow-hidden xl:h-[calc(100%-49px)] bg-[radial-gradient(circle,rgba(255,255,255,.08)_1px,transparent_1px)] [background-size:24px_24px]"><svg className="h-full w-full touch-none" onPointerDown={startPath} onPointerMove={movePath} onPointerUp={endPath} onPointerCancel={endPath}>{paths.map((path) => <polyline key={path.id} points={path.points.map((point) => point.join(",")).join(" ")} fill="none" stroke={path.userId === user.id ? "#818cf8" : "#67e8f9"} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>)}</svg><button onClick={() => { setPaths([]); void sendEvent("WHITEBOARD", { clear: true }); }} className="btn-secondary absolute right-4 top-4">Clear board</button></div>}
      </main>
      <aside className="grid h-[650px] min-h-0 grid-rows-[auto_auto_minmax(0,1fr)_auto] overflow-hidden bg-black/20 xl:h-auto">
        <div className="border-b border-white/10 p-4"><div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.15em] text-zinc-600"><Camera size={14}/>Live media</div><button onClick={() => void media.startCamera()} className="text-xs text-indigo-400">Enable</button></div><div className="grid grid-cols-2 gap-2"><video ref={media.localVideo} autoPlay muted playsInline className="aspect-video rounded-lg bg-black object-cover"/>{Object.entries(media.remoteStreams).slice(0,3).map(([id,stream]) => <RemoteVideo key={id} stream={stream}/>)}</div></div>
        <div className="border-b border-white/10 p-4"><div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.15em] text-zinc-600"><Users size={14}/>Presence</div><div className="flex flex-wrap gap-2">{room.participants.map((participant) => <div key={participant.user.id} className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[.03] px-2.5 py-1.5 text-xs"><span className={cn("h-1.5 w-1.5 rounded-full", presence[participant.user.id]?.online || participant.user.id === user.id ? "bg-emerald-400" : "bg-zinc-700")}/>{participant.user.name.split(" ")[0]}<span className="text-[9px] uppercase text-zinc-700">{participant.role}</span></div>)}</div></div>
        <div className="space-y-3 overflow-y-auto p-4">{chat.map((item) => <div key={item.id} className="rounded-xl border border-white/10 bg-white/[.025] p-3"><div className="mb-1 flex items-center justify-between"><span className="text-xs font-semibold text-indigo-300">{item.name}</span><span className="text-[9px] text-zinc-700">{new Date(item.at).toLocaleTimeString()}</span></div><p className="text-sm leading-5 text-zinc-400">{item.text}</p></div>)}</div>
        <div className="border-t border-white/10">{socketError && <div className="border-b border-amber-400/20 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">{socketError}</div>}<form onSubmit={sendChat} className="flex gap-2 p-3"><input className="input py-2" placeholder={socketReady ? "Explain your thinking…" : "Connecting live channel…"} value={message} onChange={(event) => setMessage(event.target.value)}/><button type="submit" disabled={!socketReady || !message.trim()} className="btn-primary px-3" aria-label="Send message"><Send size={15}/></button></form></div>
      </aside>
    </div>
  </div>;
}

function RemoteVideo({ stream }: { stream: MediaStream }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream; }, [stream]);
  return <video ref={ref} autoPlay playsInline className="aspect-video rounded-lg bg-black object-cover"/>;
}
