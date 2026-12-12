"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import LoginForm from "@/components/LoginForm";
import ApprovalCard from "@/components/ApprovalCard";
import { AuthError, streamChat, type ChatMessage } from "@/lib/chat";
import type { PendingAction } from "@/lib/pending";

type ToolStatus = { name: string; state: "running" | "done" | "failed" };
type UiMessage = ChatMessage & { tools?: ToolStatus[]; approvals?: PendingAction[]; error?: string };

const TOOL_LABELS: Record<string, string> = {
  search_flights: "Searching flights",
  get_booking: "Looking up booking",
  get_fare_rules: "Checking fare rules",
  list_airports: "Listing airports",
  list_my_bookings: "Listing your bookings",
  propose_booking: "Preparing a booking proposal",
  propose_cancel: "Preparing a cancellation proposal",
};

function finishTool(tools: ToolStatus[], name: string, ok: boolean): ToolStatus[] {
  const next = [...tools];
  const i = next.findIndex((t) => t.name === name && t.state === "running");
  if (i >= 0) next[i] = { ...next[i], state: ok ? "done" : "failed" };
  return next;
}

export default function Home() {
  // undefined = still checking, null = logged out, string = logged-in email
  const [user, setUser] = useState<string | null | undefined>(undefined);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.loggedIn ? d.email : null))
      .catch(() => setUser(null));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function updateLast(fn: (m: UiMessage) => UiMessage) {
    setMessages((prev) => prev.map((m, i) => (i === prev.length - 1 ? fn(m) : m)));
  }

  // Never leave one user's conversation on screen for the next user.
  function endSession() {
    setMessages([]);
    setInput("");
    setUser(null);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    endSession();
  }

  async function send() {
    const text = input.trim();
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
        }
      });
    } catch (e) {
      if (e instanceof AuthError) endSession();
      else updateLast((m) => ({ ...m, error: e instanceof Error ? e.message : "Something went wrong" }));
    } finally {
      setBusy(false);
    }
  }

  if (user === undefined) return <main className="p-4 text-sm text-gray-500">Loading...</main>;
  if (user === null) return <LoginForm onLoggedIn={(email) => { setMessages([]); setUser(email); }} />;

  return (
    <main className="mx-auto flex h-screen w-full max-w-5xl flex-col p-4">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Airline Copilot</h1>
        <Link href="/search" className="text-sm text-blue-600 hover:underline">Search flights</Link>
        <div className="text-sm text-gray-500">
          {user}{" "}
          <button onClick={logout} className="ml-2 text-blue-600 underline">Log out</button>
        </div>
      </header>

      <div className="min-h-0 w-full flex-1 space-y-3 overflow-y-auto">
        {messages.length === 0 && (
          <p className="text-sm text-gray-500">
            Try: &ldquo;Find flights from Delhi to Mumbai tomorrow&rdquo; or &ldquo;Status of booking ABC123&rdquo;
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : ""}>
            {m.tools?.map((t, j) => (
              <div key={j} className="mb-1 text-xs text-gray-500">
                {t.state === "running" ? "…" : t.state === "done" ? "✓" : "!"}{" "}
                {TOOL_LABELS[t.name] ?? t.name}
              </div>
            ))}
            {m.content && (
              <div
                className={`inline-block max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-left ${
                  m.role === "user" ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-900"
                }`}
              >
                {m.content}
              </div>
            )}
            {m.approvals?.map((a) => (
              <ApprovalCard
                key={a.id}
                action={a}
                onAuthExpired={endSession}
                onResolved={(text) =>
                  setMessages((prev) => [...prev, { role: "assistant", content: text }])
                }
              />
            ))}
            {m.error && <div className="text-sm text-red-600">{m.error}</div>}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="mt-4 mb-4 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about flights, bookings, fare rules..."
          className="flex-1 rounded border border-gray-600 bg-gray-800 px-3 py-2 text-base text-white placeholder:text-gray-300"
        />
        <button disabled={busy} className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50">
          Send
        </button>
      </form>
    </main>
  );
}
