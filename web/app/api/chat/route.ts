import { getToken } from "@/lib/session";

const AGENT_URL = process.env.AGENT_URL ?? "http://localhost:8000";

export async function POST(req: Request) {
  const token = await getToken();
  if (!token) {
    return Response.json({ detail: "Not logged in" }, { status: 401 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${AGENT_URL}/chat/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: await req.text(),
      signal: req.signal,   // if the browser disconnects, stop the upstream call too
    });
  } catch {
    return Response.json({ detail: "Agent service is unreachable" }, { status: 502 });
  }

  // Pass the stream straight through, without buffering it.
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}