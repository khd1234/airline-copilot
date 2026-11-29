import { decodePayload, setSession } from "@/lib/session";

const SPRING_URL = process.env.SPRING_URL ?? "http://localhost:8080";

export async function authenticate(path: "login" | "register", body: unknown) {
  let res: Response;
  try {
    res = await fetch(`${SPRING_URL}/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return Response.json({ detail: "Booking service is unreachable" }, { status: 502 });
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return Response.json({ detail: data.detail ?? "Request failed" }, { status: res.status });
  }

  // The token goes into an httpOnly cookie. The browser never sees it.
  await setSession(data.access_token, data.expires_in);
  const payload = decodePayload(data.access_token);
  return Response.json({ email: payload?.email ?? null });
}