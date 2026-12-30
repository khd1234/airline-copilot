export type ChatMessage = { role: "user" | "assistant"; content: string };
import type { PendingAction } from "@/lib/pending";

export type StreamEvent =
  | { type: "token"; text: string }
  | { type: "tool_start"; name: string; arguments: string }
  | { type: "tool_result"; name: string; ok: boolean }
  | { type: "sources"; sources: { source: string; section: string }[] }
  | { type: "done"; provider: string }
  | { type: "auth_expired" }
  | { type: "error"; message: string }
  | { type: "approval_required"; action: PendingAction };

// Thrown when the server says we are not logged in (or the session expired).
export class AuthError extends Error {}

export async function streamChat(
  messages: ChatMessage[],
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal
) {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages }),
    signal,
  });
  if (res.status === 401) throw new AuthError("Not logged in");
  if (!res.ok || !res.body) throw new Error(`Request failed (${res.status})`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";
    for (const part of parts) {
      if (part.startsWith("data: ")) {
        onEvent(JSON.parse(part.slice(6)) as StreamEvent);
      }
    }
  }
}