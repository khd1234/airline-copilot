import { getToken } from "@/lib/session";

const SPRING_URL = process.env.SPRING_URL ?? "http://localhost:8080";
const UUID = /^[0-9a-f-]{36}$/i;

export async function callPending(id: string, verb: "approve" | "reject", body: unknown) {
  if (!UUID.test(id)) {
    return Response.json({ detail: "Invalid action id" }, { status: 400 });
  }
  const token = await getToken();
  if (!token) {
    return Response.json({ detail: "Not logged in" }, { status: 401 });
  }

  let res: Response;
  try {
    res = await fetch(`${SPRING_URL}/pending-actions/${id}/${verb}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return Response.json({ detail: "Booking service is unreachable" }, { status: 502 });
  }
  // Pass Spring's answer (and status code) straight back.
  return new Response(await res.text(), {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
}