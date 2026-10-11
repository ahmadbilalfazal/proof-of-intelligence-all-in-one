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
  industry: string;
  workspacePreset: string;
  enabledTools: string[];
  capacity: number;
  allowSpectators: boolean;
  host: { id: string; name: string };
  participants: Array<{ role: string; recordingConsent: boolean; user: { id: string; name: string; avatarUrl: string | null } }>;
  viewer?: { participantRole: string | null; invited: boolean };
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
  const [active, setActive] = useState<"code" | "notes" | "whiteboard">("notes");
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
    if (room?.status !== "LIVE") return;
    const timer = setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [room?.status]);
  useEffect(() => {
    if (!room) return;
    const tools = room.enabledTools ?? [];
    const allowed =
      active === "code" ? tools.includes("CODE") :
      active === "whiteboard" ? tools.includes("WHITEBOARD") :
      tools.includes("NOTES");
    if (allowed) return;
    if (tools.includes("NOTES")) setActive("notes");
    else if (tools.includes("WHITEBOARD")) setActive("whiteboard");
    else if (tools.includes("CODE")) setActive("code");
  }, [active, room]);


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

  useEffect(() => {
    if (!joined) return;
    let cancelled = false;

    api.get<any[]>(`/api/rooms/${roomId}/replay`)
      .then((events) => {
        if (cancelled) return;
        const nextChat: Chat[] = [];
        let nextCode = starters.typescript.value;
        let nextLanguage = "typescript";
        let nextNotes = "";
        let nextPaths: DrawPath[] = [];
        let nextSeconds = 30 * 60;

        for (const event of events) {
          if (event.type === "CHAT") {
            nextChat.push({
              id: event.id,
              userId: event.userId,
              name: event.user?.name ?? "Participant",
              text: String(event.payload?.text ?? ""),
              at: event.createdAt,
            });
          }
          if (event.type === "CODE_UPDATE") {
            if (typeof event.payload?.content === "string") nextCode = event.payload.content;
            if (typeof event.payload?.language === "string") nextLanguage = event.payload.language;
          }
          if (event.type === "NOTES_UPDATE" && typeof event.payload?.content === "string") {
            nextNotes = event.payload.content;
          }
          if (event.type === "WHITEBOARD" && event.payload?.clear) nextPaths = [];
          if (event.type === "WHITEBOARD" && event.payload?.path) nextPaths.push(event.payload.path as DrawPath);
          if (event.type === "TIMER" && typeof event.payload?.seconds === "number") nextSeconds = event.payload.seconds;
        }

        setChat(nextChat);
        setCode(nextCode);
        setLanguage(nextLanguage);
        setNotes(nextNotes);
        setPaths(nextPaths);
        setSeconds(nextSeconds);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [joined, roomId]);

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
    if (room?.status !== "LIVE") throw new Error("The room is not live");
    if (!socket.connected) throw new Error("The real-time connection is not ready");
    return emitWithAck(socket, "room:event", { roomId, operationId: crypto.randomUUID(), type, payload });
  }, [room?.status, roomId, socket]);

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
    const role = room?.participants.find((participant) => participant.user.id === user?.id)?.role;
    if (room?.status !== "LIVE" || role === "SPECTATOR") return;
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

  if (!room || !user) return <div className="text-sm subtle-text">Loading room…</div>;

  if (!joined) {
    const closed = room.status === "COMPLETED" || room.status === "CANCELLED";
    return (
      <>
        <PageHeader
          eyebrow={`${room.industry} · ${room.workspacePreset.replaceAll("_", " ")}`}
          title={room.title}
          description={room.description || "A live workspace for collaborative work and evidence."}
        />
        <div className="mx-auto max-w-xl section-card">
          <div className="section-card-header">
            <div>
              <h2>{closed ? "Session closed" : "Join Proof Session"}</h2>
              <p>Hosted by {room.host.name} · {room.participants.length}/{room.capacity} present</p>
            </div>
            <Badge>{room.status}</Badge>
          </div>
          <div className="p-5">
            {closed ? (
              <div className="text-sm subtle-text">
                This session has ended. Only participants can access its completed work and report.
              </div>
            ) : (
              <>
                {room.type === "PRIVATE" && (
                  <div>
                    <label className="label">Access code</label>
                    <input
                      className="input"
                      type="password"
                      value={accessCode}
                      onChange={(event) => setAccessCode(event.target.value)}
                    />
                  </div>
                )}
                {room.allowSpectators && (
                  <label className="mt-4 flex items-center gap-2 text-xs subtle-text">
                    <input
                      type="checkbox"
                      checked={asSpectator}
                      onChange={(event) => setAsSpectator(event.target.checked)}
                    />
                    Join as spectator
                  </label>
                )}
                {joinError && <div className="form-error mt-4">{joinError}</div>}
                <button onClick={join} className="btn-primary mt-5 w-full">Join session</button>
              </>
            )}
          </div>
        </div>
      </>
    );
  }

  const timer = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const workspaceTabs: Array<{ value: typeof active; Icon: LucideIcon; label: string }> = [
    ...(room.enabledTools.includes("CODE") ? [{ value: "code" as const, Icon: Code2, label: "Code" }] : []),
    ...(room.enabledTools.includes("NOTES") ? [{ value: "notes" as const, Icon: FileText, label: "Notes" }] : []),
    ...(room.enabledTools.includes("WHITEBOARD") ? [{ value: "whiteboard" as const, Icon: Palette, label: "Whiteboard" }] : []),
  ];
  const currentParticipant = room.participants.find((participant) => participant.user.id === user.id);
  const live = room.status === "LIVE";
  const canEdit = live && currentParticipant?.role !== "SPECTATOR";
  const isHost = room.host.id === user.id;

  return (
    <div className="room-shell">
      <header className="room-topbar">
        <div className="room-title-wrap">
          <span className={live ? "room-live-dot" : "h-2 w-2 rounded-full bg-[#58616c]"} />
          <div className="min-w-0">
            <strong>{room.title}</strong>
            <small>{room.industry} · {room.workspacePreset.replaceAll("_", " ")} · {room.status}</small>
          </div>
        </div>

        <div className="room-actions">
          <div className="room-timer">{timer}</div>
          {isHost && (
            <>
              <button
                type="button"
                className="room-icon-action"
                disabled={!live}
                title="Reset timer"
                onClick={() => {
                  setSeconds(30 * 60);
                  if (live) void sendEvent("TIMER", { seconds: 30 * 60 });
                }}
              >
                <CircleStop size={14} />
              </button>
              {room.status === "SCHEDULED" && (
                <button type="button" onClick={() => void setRoomStatus("start")} className="room-action">
                  <Radio size={13} /> Start room
                </button>
              )}
              {room.status === "LIVE" && (
                <button type="button" onClick={() => void setRoomStatus("end")} className="room-action room-action-danger">
                  End room
                </button>
              )}
            </>
          )}

          {room.enabledTools.includes("VIDEO") && (
            <>
              <button
                type="button"
                onClick={() => void toggleRecordingConsent()}
                className={cn("room-action", currentParticipant?.recordingConsent && "room-action-active")}
              >
                Record {currentParticipant?.recordingConsent ? "allowed" : "off"}
              </button>
              <button type="button" disabled={!live} onClick={() => void media.toggleMic()} className={cn("room-icon-action", media.micOn && "room-action-active")}>
                {media.micOn ? <Mic size={14} /> : <MicOff size={14} />}
              </button>
              <button type="button" disabled={!live} onClick={() => void media.toggleCamera()} className={cn("room-icon-action", media.cameraOn && "room-action-active")}>
                {media.cameraOn ? <Video size={14} /> : <VideoOff size={14} />}
              </button>
              <button type="button" disabled={!live} onClick={() => void media.shareScreen()} className="room-icon-action" title="Share screen">
                <MonitorUp size={14} />
              </button>
            </>
          )}
        </div>
      </header>

      {!live && (
        <div className="room-alert">
          {room.status === "SCHEDULED"
            ? "The room has not started yet. Collaborative evidence and media become active when the host starts the room."
            : "This room is complete. You are viewing the final collaborative state in read-only mode."}
        </div>
      )}

      <div className="room-layout" style={!live ? { height: "calc(100vh - 143px)" } : undefined}>
        <main className="room-main">
          <div className="room-tool-tabs">
            <div className="flex gap-1">
              {workspaceTabs.map(({ value, Icon, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setActive(value)}
                  className={cn("room-tool-tab", active === value && "room-tool-tab-active")}
                >
                  <Icon size={13} /> {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="room-icon-action"
              title="Enter full screen"
              onClick={() => void document.documentElement.requestFullscreen?.()}
            >
              <Maximize2 size={13} />
            </button>
          </div>

          {active === "code" && (
            <div className="room-code-shell">
              <div className="min-h-0 overflow-hidden">
                <div className="room-editor-head">
                  <select
                    className="room-select"
                    value={language}
                    disabled={!canEdit}
                    onChange={(event) => {
                      const next = event.target.value;
                      setLanguage(next);
                      setCode(starters[next].value);
                      if (canEdit) void sendEvent("CODE_UPDATE", { content: starters[next].value, language: next });
                    }}
                  >
                    {Object.keys(starters).map((item) => <option key={item}>{item}</option>)}
                  </select>
                  <button
                    type="button"
                    onClick={execute}
                    disabled={running || !canEdit}
                    className="room-run-button"
                  >
                    <Play size={12} /> {running ? "Running" : "Run"}
                  </button>
                </div>
                <Editor
                  height="calc(100% - 40px)"
                  language={language === "cpp" ? "cpp" : language}
                  theme="vs-dark"
                  value={code}
                  onChange={(value) => {
                    const next = value ?? "";
                    setCode(next);
                    if (canEdit) void sendEvent("CODE_UPDATE", { content: next, language }).catch(() => undefined);
                  }}
                  options={{
                    readOnly: !canEdit,
                    minimap: { enabled: false },
                    fontSize: 13,
                    lineHeight: 21,
                    wordWrap: "on",
                    padding: { top: 14 },
                    automaticLayout: true,
                    scrollBeyondLastLine: false,
                    renderLineHighlight: "line",
                  }}
                />
              </div>
              <div className="room-output">
                <div className="room-output-head">
                  <span>Execution output</span>
                  {run && <span>{run.durationMs}ms · exit {run.exitCode}</span>}
                </div>
                <pre>{run ? `${run.stdout}${run.stderr ? `\n${run.stderr}` : ""}` : "Run code to see sandbox output."}</pre>
              </div>
            </div>
          )}

          {active === "notes" && (
            <textarea
              className="room-notes"
              readOnly={!canEdit}
              placeholder={canEdit ? "Capture assumptions, decisions, hypotheses, equations, and explanations…" : "Notes are read-only while the room is not live."}
              value={notes}
              onChange={(event) => {
                setNotes(event.target.value);
                if (canEdit) void sendEvent("NOTES_UPDATE", { content: event.target.value }).catch(() => undefined);
              }}
            />
          )}

          {active === "whiteboard" && (
            <div className="room-whiteboard">
              <svg
                className="h-full w-full touch-none"
                onPointerDown={startPath}
                onPointerMove={movePath}
                onPointerUp={endPath}
                onPointerCancel={endPath}
              >
                {paths.map((path) => (
                  <polyline
                    key={path.id}
                    points={path.points.map((point) => point.join(",")).join(" ")}
                    fill="none"
                    stroke={path.userId === user.id ? "#75aee7" : "#71c7a7"}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </svg>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setPaths([]);
                    void sendEvent("WHITEBOARD", { clear: true });
                  }}
                  className="room-action absolute right-3 top-3"
                >
                  Clear board
                </button>
              )}
            </div>
          )}
        </main>

        <aside className="room-side">
          {room.enabledTools.includes("VIDEO") && (
            <div className="room-side-section">
              <div className="room-side-heading">
                <span className="flex items-center gap-1.5"><Camera size={12} /> Live media</span>
                <button
                  type="button"
                  disabled={!live}
                  onClick={() => void media.startCamera()}
                  className="normal-case tracking-normal text-[9px]"
                  style={{ color: "var(--room-accent)" }}
                >
                  Enable
                </button>
              </div>
              <div className="room-video-grid">
                <video ref={media.localVideo} autoPlay muted playsInline />
                {Object.entries(media.remoteStreams).slice(0, 3).map(([id, stream]) => (
                  <RemoteVideo key={id} stream={stream} />
                ))}
              </div>
            </div>
          )}

          <div className="room-side-section">
            <div className="room-side-heading">
              <span className="flex items-center gap-1.5"><Users size={12} /> Participants</span>
              <span>{room.participants.length}</span>
            </div>
            <div className="room-presence-list">
              {room.participants.map((participant) => (
                <div key={participant.user.id} className="room-presence-person">
                  <i className={presence[participant.user.id]?.online || participant.user.id === user.id ? "online" : ""} />
                  {participant.user.name.split(" ")[0]}
                  <span className="text-[8px] opacity-50">{participant.role}</span>
                </div>
              ))}
            </div>
          </div>

          {room.enabledTools.includes("CHAT") ? (
            <>
              <div className="room-chat-list">
                {chat.length ? chat.map((item) => (
                  <div key={item.id} className="room-chat-message">
                    <div className="room-chat-meta">
                      <strong>{item.name}</strong>
                      <time>{new Date(item.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
                    </div>
                    <p>{item.text}</p>
                  </div>
                )) : (
                  <div className="pt-4 text-center text-[10px]" style={{ color: "var(--room-muted)" }}>
                    Chat messages from this session appear here.
                  </div>
                )}
              </div>

              <div className="room-composer">
                {socketError && <div className="room-alert mb-2 !border !text-[9px]">{socketError}</div>}
                <form onSubmit={sendChat}>
                  <input
                    disabled={!live || !socketReady}
                    placeholder={live ? (socketReady ? "Message the session" : "Connecting…") : "Session is not live"}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                  />
                  <button type="submit" disabled={!live || !socketReady || !message.trim()} aria-label="Send message">
                    <Send size={13} />
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="room-chat-list">
              {socketError && <div className="room-alert !border !text-[9px]">{socketError}</div>}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function RemoteVideo({ stream }: { stream: MediaStream }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream; }, [stream]);
  return <video ref={ref} autoPlay playsInline />;
}
