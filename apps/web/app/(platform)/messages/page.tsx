"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { io } from "socket.io-client";
import { Search, Send } from "lucide-react";
import { api, getAccessToken } from "@/lib/api";
import { Avatar, PageHeader } from "@/components/ui";
import { useAuth } from "@/components/auth-provider";

function browserSocketUrl() {
  if (typeof window === "undefined") return process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:4000";
  return process.env.NEXT_PUBLIC_SOCKET_URL ?? `${window.location.protocol}//${window.location.hostname}:4000`;
}

export default function Messages() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { data: conversations = [] } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => api.get<any[]>("/api/social/conversations"),
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [text, setText] = useState("");
  const [socketReady, setSocketReady] = useState(false);
  const [sendError, setSendError] = useState("");

  const { data: messages = [] } = useQuery({
    queryKey: ["messages", selected],
    queryFn: () => selected ? api.get<any[]>(`/api/social/conversations/${selected}/messages`) : Promise.resolve([]),
    enabled: Boolean(selected),
  });

  const socket = useMemo(
    () =>
      io(browserSocketUrl(), {
        autoConnect: false,
        auth: { token: getAccessToken() },
        transports: ["websocket", "polling"],
      }),
    [],
  );

  useEffect(() => {
    const requested = searchParams.get("conversation");
    if (requested && conversations.some((conversation: any) => conversation.id === requested)) {
      setSelected(requested);
    } else if (!selected && conversations[0]?.id) {
      setSelected(conversations[0].id);
    }
  }, [conversations, searchParams, selected]);

  useEffect(() => {
    socket.auth = { token: getAccessToken() };

    const onConnect = () => {
      setSocketReady(true);
      setSendError("");
    };
    const onDisconnect = () => setSocketReady(false);
    const onConnectError = (error: Error) => {
      setSocketReady(false);
      setSendError(error.message || "Messaging connection failed");
    };
    const onMessage = () => {
      void queryClient.invalidateQueries({ queryKey: ["messages"] });
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    };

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

    socket.timeout(8000).emit(
      "message:send",
      { conversationId: selected, content },
      (error: Error | null, response: any) => {
        if (error || !response?.ok) {
          setSendError(response?.error ?? error?.message ?? "Message could not be sent");
          return;
        }
        setText("");
        setSendError("");
        void queryClient.invalidateQueries({ queryKey: ["messages", selected] });
        void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      },
    );
  }

  const selectedConversation = conversations.find((conversation: any) => conversation.id === selected);
  const selectedOthers = selectedConversation?.members?.filter((member: any) => member.userId !== user?.id) ?? [];
  const visibleConversations = conversations.filter((conversation: any) => {
    const names = conversation.members
      .filter((member: any) => member.userId !== user?.id)
      .map((member: any) => member.user.name)
      .join(" ");
    return names.toLowerCase().includes(filter.toLowerCase());
  });

  return (
    <>
      <PageHeader title="Messages" description="Private conversations with people you work with and meet on Proof." />

      <section className="section-card grid min-h-[650px] overflow-hidden lg:grid-cols-[310px_1fr]">
        <aside className="border-b lg:border-b-0 lg:border-r" style={{ borderColor: "var(--line)" }}>
          <div className="border-b p-3" style={{ borderColor: "var(--line)" }}>
            <label className="flex min-h-9 items-center gap-2 rounded-md bg-[var(--surface-2)] px-3">
              <Search size={14} className="subtle-text" />
              <input
                className="min-w-0 flex-1 border-0 bg-transparent text-xs outline-none"
                placeholder="Search conversations"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
            </label>
          </div>

          <div className="max-h-[590px] overflow-y-auto">
            {visibleConversations.map((conversation: any) => {
              const others = conversation.members.filter((member: any) => member.userId !== user?.id);
              const name = others.map((member: any) => member.user.name).join(", ") || "Conversation";
              const avatar = others[0]?.user?.avatarUrl;
              return (
                <button
                  type="button"
                  onClick={() => setSelected(conversation.id)}
                  key={conversation.id}
                  className="flex w-full gap-3 border-b p-3.5 text-left hover:bg-[var(--surface-2)]"
                  style={{
                    borderColor: "var(--line)",
                    background: selected === conversation.id ? "var(--surface-2)" : undefined,
                  }}
                >
                  <Avatar name={name} src={avatar} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold">{name}</div>
                    <div className="mt-1 truncate text-[11px] subtle-text">
                      {conversation.messages?.[0]?.content ?? "Start the conversation"}
                    </div>
                  </div>
                </button>
              );
            })}
            {!visibleConversations.length && (
              <div className="p-6 text-center text-xs subtle-text">No conversations found.</div>
            )}
          </div>
        </aside>

        <section className="flex min-h-[520px] flex-col">
          <header className="flex min-h-16 items-center gap-3 border-b px-4" style={{ borderColor: "var(--line)" }}>
            {selectedOthers.length ? (
              <>
                <Avatar
                  name={selectedOthers.map((member: any) => member.user.name).join(" ")}
                  src={selectedOthers[0]?.user?.avatarUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">
                    {selectedOthers.map((member: any) => member.user.name).join(", ")}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] subtle-text">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: socketReady ? "var(--success)" : "var(--faint)" }}
                    />
                    {socketReady ? "Connected" : "Reconnecting"}
                  </div>
                </div>
              </>
            ) : (
              <span className="text-xs subtle-text">Select a conversation</span>
            )}
          </header>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[var(--surface-2)] p-4">
            {selected ? (
              messages.map((message: any) => {
                const mine = message.sender.id === user?.id;
                return (
                  <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[78%] px-3.5 py-2.5 text-sm leading-5 ${
                        mine
                          ? "rounded-[14px_14px_4px_14px] bg-[var(--brand)] text-white"
                          : "rounded-[14px_14px_14px_4px] border bg-[var(--surface)]"
                      }`}
                      style={!mine ? { borderColor: "var(--line)" } : undefined}
                    >
                      {!mine && <div className="mb-1 text-[10px] font-semibold">{message.sender.name}</div>}
                      <div>{message.content}</div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="grid h-full place-items-center text-xs subtle-text">
                Select a conversation to start messaging.
              </div>
            )}
          </div>

          {selected && (
            <div className="border-t bg-[var(--surface)]" style={{ borderColor: "var(--line)" }}>
              {sendError && <div className="form-error m-3 mb-0">{sendError}</div>}
              <form onSubmit={send} className="flex gap-2 p-3">
                <input
                  className="input"
                  placeholder={socketReady ? "Write a message" : "Connecting…"}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
                <button
                  type="submit"
                  disabled={!socketReady || !text.trim()}
                  className="btn-primary !px-3"
                  aria-label="Send message"
                >
                  <Send size={15} />
                </button>
              </form>
            </div>
          )}
        </section>
      </section>
    </>
  );
}
