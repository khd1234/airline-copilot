"use client";

import { useEffect, useRef, useState } from "react";
import ApprovalCard from "@/components/ApprovalCard";
import AuthGate, { useSession } from "@/components/AuthGate";
import RichText from "@/components/RichText";
import {
  AlertIcon,
  ArrowUpIcon,
  CheckIcon,
  LogoMark,
  SearchIcon,
  ShieldCheckIcon,
  TicketIcon,
} from "@/components/icons";
import { Spinner } from "@/components/ui";
import { AuthError, streamChat, type ChatMessage } from "@/lib/chat";
import type { PendingAction } from "@/lib/pending";

type ToolStatus = { name: string; state: "running" | "done" | "failed" };
type Source = { source: string; section: string };
type UiMessage = ChatMessage & {
  tools?: ToolStatus[];
  approvals?: PendingAction[];
  sources?: Source[];          // new
  error?: string;
};

const TOOL_LABELS: Record<string, string> = {
  search_flights: "Searching flights",
  get_booking: "Looking up booking",
  get_fare_rules: "Checking fare rules",
  list_airports: "Listing airports",
  list_my_bookings: "Listing your bookings",
  propose_booking: "Preparing a booking proposal",
  propose_cancel: "Preparing a cancellation proposal",
  search_policies: "Searching policies",
};

const SUGGESTIONS = [
  { icon: SearchIcon, text: "Find flights from Delhi to Mumbai tomorrow" },
  { icon: TicketIcon, text: "What is the status of booking ABC123?" },
  { icon: ShieldCheckIcon, text: "What are the cancellation rules for a Saver fare?" },
  { icon: AlertIcon, text: "Cancel booking ABC123" },
];

function finishTool(tools: ToolStatus[], name: string, ok: boolean): ToolStatus[] {
  const next = [...tools];
  const i = next.findIndex((t) => t.name === name && t.state === "running");
  if (i >= 0) next[i] = { ...next[i], state: ok ? "done" : "failed" };
  return next;
}

function ToolChip({ tool }: { tool: ToolStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-muted">
      {tool.state === "running" ? (
        <Spinner className="h-3 w-3" />
      ) : tool.state === "done" ? (
        <CheckIcon className="h-3 w-3 text-success" />
      ) : (
        <AlertIcon className="h-3 w-3 text-danger" />
      )}
      {TOOL_LABELS[tool.name] ?? tool.name}
    </span>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-1" aria-label="Assistant is typing">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="typing-dot h-1.5 w-1.5 rounded-full bg-subtle"
          style={{ animationDelay: `${i * 0.16}s` }}
        />
      ))}
    </span>
  );
}

function ChatView() {
  const { expire } = useSession();
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  function updateLast(fn: (m: UiMessage) => UiMessage) {
    setMessages((prev) => prev.map((m, i) => (i === prev.length - 1 ? fn(m) : m)));
  }

  // Ending the session unmounts this view, which also clears the conversation from the screen.
  function endSession() {
    expire();
  }

  async function send(override?: string) {
    const text = (override ?? input).trim();
    if (!text || busy) return;
    setInput("");
    setBusy(true);

    const history: ChatMessage[] = [
      ...messages.filter((m) => m.content).map(({ role, content }) => ({ role, content })),
      { role: "user", content: text },
    ];
    setMessages((prev) => [
      ...prev,
      { role: "user", content: text },
      { role: "assistant", content: "", tools: [] },
    ]);

    try {
      await streamChat(history, (event) => {
        if (event.type === "token") {
          updateLast((m) => ({ ...m, content: m.content + event.text }));
        } else if (event.type === "tool_start") {
          updateLast((m) => ({
            ...m,
            tools: [...(m.tools ?? []), { name: event.name, state: "running" }],
          }));
        } else if (event.type === "tool_result") {
          updateLast((m) => ({ ...m, tools: finishTool(m.tools ?? [], event.name, event.ok) }));
        } else if (event.type === "auth_expired") {
          endSession();
        } else if (event.type === "error") {
          updateLast((m) => ({ ...m, error: event.message }));
        } else if (event.type === "approval_required") {
          updateLast((m) => ({ ...m, approvals: [...(m.approvals ?? []), event.action] }));
        } else if (event.type === "sources") {
          updateLast((m) => ({ ...m, sources: event.sources }));
        }
      });
    } catch (e) {
      if (e instanceof AuthError) endSession();
      else updateLast((m) => ({ ...m, error: e instanceof Error ? e.message : "Something went wrong" }));
    } finally {
      setBusy(false);
    }
  }

  const lastIndex = messages.length - 1;

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto py-6" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center pb-6 text-center">
            <LogoMark className="h-12 w-12" />
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">How can I help with your trip?</h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
              I can search flights, look up bookings and explain fare rules. When something costs or
              refunds money, I prepare it and you approve it.
            </p>
            <div className="mt-8 grid w-full max-w-xl gap-2.5 sm:grid-cols-2">
              {SUGGESTIONS.map(({ icon: Icon, text }) => (
                <button
                  key={text}
                  onClick={() => send(text)}
                  disabled={busy}
                  className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5 text-left text-sm shadow-card transition-colors hover:border-accent/40 hover:bg-accent-soft/50 disabled:opacity-50"
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" />
                  <span>{text}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {messages.map((m, i) => {
              const isUser = m.role === "user";
              const streaming = busy && i === lastIndex && !isUser;
              return (
                <div key={i} className={`flex gap-3 ${isUser ? "justify-end" : ""}`}>
                  {!isUser && <LogoMark className="mt-0.5 h-7 w-7" />}
                  <div className={`min-w-0 ${isUser ? "max-w-[85%]" : "w-full max-w-[calc(100%-2.5rem)]"}`}>
                    {!isUser && m.tools && m.tools.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {m.tools.map((t, j) => (
                          <ToolChip key={j} tool={t} />
                        ))}
                      </div>
                    )}

                    {isUser ? (
                      <div className="whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm">
                        {m.content}
                      </div>
                    ) : m.content ? (
                      <div className="inline-block max-w-full rounded-2xl rounded-tl-md border border-line bg-surface px-4 py-2.5 text-sm leading-relaxed shadow-card">
                        <RichText text={m.content} />
                      </div>
                    ) : streaming && !m.approvals?.length && !m.error ? (
                      <div className="inline-block rounded-2xl rounded-tl-md border border-line bg-surface px-4 py-2.5 shadow-card">
                        <TypingDots />
                      </div>
                    ) : null}

                    {!isUser && m.sources && m.sources.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-subtle">Sources</span>
                        {m.sources.map((s) => (
                          <span
                            key={`${s.source}-${s.section}`}
                            title={s.source}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs text-muted"
                          >
                            <ShieldCheckIcon className="h-3 w-3 text-accent-text" />
                            {s.section}
                          </span>
                        ))}
                      </div>
                    )}

                    {m.approvals?.map((a) => (
                      <div key={a.id} className="mt-3">
                        <ApprovalCard
                          action={a}
                          onAuthExpired={endSession}
                          onResolved={(text) =>
                            setMessages((prev) => [...prev, { role: "assistant", content: text }])
                          }
                        />
                      </div>
                    ))}

                    {m.error && (
                      <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger">
                        <AlertIcon className="h-4 w-4 shrink-0" />
                        {m.error}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="pb-4 pt-2 sm:pb-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-center gap-2 rounded-2xl border border-line-strong bg-surface p-1.5 pl-4 shadow-card transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about flights, bookings or fare rules..."
            aria-label="Message"
            className="h-10 min-w-0 flex-1 bg-transparent text-sm text-fg placeholder:text-subtle focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? <Spinner className="h-4 w-4" /> : <ArrowUpIcon className="h-[18px] w-[18px]" />}
          </button>
        </form>
        <p className="mt-2 text-center text-[11px] text-subtle">
          AI can make mistakes. Check every approval card before you confirm.
        </p>
      </div>
    </>
  );
}

export default function Home() {
  return (
    <AuthGate layout="chat">
      <ChatView />
    </AuthGate>
  );
}