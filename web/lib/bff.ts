import { getToken } from "@/lib/session";

const SPRING_URL = process.env.SPRING_URL ?? "http://localhost:8080";

type Options = { method?: "GET" | "POST"; body?: unknown; auth?: boolean; headers?: Record<string, string> };

/** Call Spring and pass its status and JSON straight back to the browser. */
export async function springFetch(path: string, opts: Options = {}) {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...opts.headers };

  if (opts.auth) {
    const token = await getToken();
    if (!token) return Response.json({ detail: "Not logged in" }, { status: 401 });
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${SPRING_URL}${path}`, {
      method: opts.method ?? "GET",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      cache: "no-store",
    });
  } catch {
    return Response.json({ detail: "Booking service is unreachable" }, { status: 502 });
  }
  return new Response(await res.text(), {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
}