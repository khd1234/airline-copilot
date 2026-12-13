import { springFetch } from "@/lib/bff";

export async function GET() {
  return springFetch("/bookings", { auth: true });
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const passengers = Array.isArray(b?.passengers)
    ? b.passengers.map((p: { full_name?: unknown }) => ({ full_name: String(p?.full_name ?? "") }))
    : [];

  if (
    typeof b?.flight_id !== "string" ||
    typeof b?.contact_email !== "string" ||
    passengers.length < 1 ||
    passengers.length > 9
  ) {
    return Response.json({ detail: "Invalid booking request" }, { status: 400 });
  }

  // Rebuild the body: only the fields we expect go to Spring.
  const idempotencyKey = req.headers.get("Idempotency-Key")?.trim();
  return springFetch("/bookings", {
    method: "POST",
    auth: true,
    headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    body: { flight_id: b.flight_id, contact_email: b.contact_email, passengers },
  });
}