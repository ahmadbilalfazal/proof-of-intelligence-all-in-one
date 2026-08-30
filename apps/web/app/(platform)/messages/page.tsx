"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { io } from "socket.io-client";
import { Send } from "lucide-react";
import { api, getAccessToken } from "@/lib/api";
import { PageHeader } from "@/components/ui";
import { useAuth } from "@/components/auth-provider";

function browserSocketUrl() {
  if (typeof window === "undefined") return process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:4000";
  return process.env.NEXT_PUBLIC_SOCKET_URL ?? `${window.location.protocol}//${window.location.hostname}:4000`;
}

export default function Messages() {
  const queryClient = useQueryClient();
  const search = useSearchParams();
  const { user } = useAuth();
  const { data: conversations = [] } = useQuery({ queryKey: ["conversations"], queryFn: () => api.get<any[]>("/api/social/conversations") });
  const [selected, setSelected] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [socketReady, setSocketReady] = useState(false);
  const [sendError, setSendError] = useState("");
  const { data: messages = [] } = useQuery({
    queryKey: ["messages", selected],
    queryFn: () => selected ? api.get<any[]>(`/api/social/conversations/${selected}/messages`) : Promise.resolve([]),
    enabled: Boolean(selected),
  });
  const socket = useMemo(() => io(browserSocketUrl(), { autoConnect: false, auth: { token: getAccessToken() }, transports: ["websocket", "polling"] }), []);

  useEffect(() => {
    const requested = search.get("conversation");
    if (requested && conversations.some((conversation: any) => conversation.id === requested)) setSelected(requested);
    else if (!selected && conversations[0]?.id) setSelected(conversations[0].id);
  }, [conversations, search, selected]);

  useEffect(() => {
    socket.auth = { token: getAccessToken() };
    const onConnect = () => { setSocketReady(true); setSendError(""); };
    const onDisconnect = () => setSocketReady(false);
    const onConnectError = (error: Error) => { setSocketReady(false); setSendError(error.message || "Messaging connection failed"); };
    const onMessage = () => void queryClient.invalidateQueries({ queryKey: ["messages"] });
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("message:new", onMessage);
    socket.connect();
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("message:new", onMessage);
      socket.disconnect();
    };
  }, [socket, queryClient]);

  function send(event?: FormEvent) {
    event?.preventDefault();
    const content = text.trim();
    if (!selected || !content) return;
    if (!socketReady) {
      setSendError("Messaging is reconnecting. Your message has not been sent.");
      return;
    }
    socket.timeout(8000).emit("message:send", { conversationId: selected, content }, (error: Error | null, response: any) => {
      if (error || !response?.ok) {
        setSendError(response?.error ?? error?.message ?? "Message could not be sent");
        return;
      }
      setText("");
      setSendError("");
      void queryClient.invalidateQueries({ queryKey: ["messages", selected] });
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    });
  }

  return <>
    <PageHeader eyebrow="Private collaboration" title="Messages" description="Direct conversations with candidates, collaborators, researchers, and recruiters." />
    <div className="panel grid min-h-[650px] overflow-hidden lg:grid-cols-[320px_1fr]">
      <aside className="border-b border-white/10 lg:border-b-0 lg:border-r">
        <div className="border-b border-white/10 p-4 text-xs font-semibold uppercase tracking-[.15em] text-zinc-600">Conversations</div>
        {conversations.map((conversation: any) => {
          const others = conversation.members.filter((member: any) => member.userId !== user?.id);
          return <button type="button" onClick={() => setSelected(conversation.id)} key={conversation.id} className={`block w-full border-b border-white/5 p-4 text-left hover:bg-white/[.03] ${selected === conversation.id ? "bg-white/[.05]" : ""}`}>
            <div className="text-sm font-medium">{others.map((member: any) => member.user.name).join(", ")}</div>
            <div className="mt-1 truncate text-xs text-zinc-600">{conversation.messages?.[0]?.content ?? "Start the conversation"}</div>
          </button>;
        })}
      </aside>
      <section className="flex min-h-[500px] flex-col">
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
          {selected ? messages.map((message: any) => <div key={message.id} className="max-w-xl border border-white/10 bg-white/[.035] p-3"><div className="mb-1 text-xs font-semibold text-indigo-300">{message.sender.name}</div><div className="text-sm text-zinc-300">{message.content}</div></div>) : <div className="grid h-full place-items-center text-sm text-zinc-700">Select a conversation.</div>}
        </div>
        {selected && <div className="border-t border-white/10">{sendError && <div className="border-b border-red-500/20 bg-red-500/10 px-4 py-2 text-xs text-red-300">{sendError}</div>}<form onSubmit={send} className="flex gap-2 p-4"><input className="input" placeholder={socketReady ? "Write a message…" : "Connecting messaging…"} value={text} onChange={(event) => setText(event.target.value)} /><button type="submit" disabled={!socketReady || !text.trim()} className="btn-primary"><Send size={16} /></button></form></div>}
      </section>
    </div>
  </>;
}
