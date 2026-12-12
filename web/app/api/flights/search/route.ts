import { springFetch } from "@/lib/bff";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const origin = (q.get("origin") ?? "").toUpperCase();
  const destination = (q.get("destination") ?? "").toUpperCase();
  const date = q.get("date") ?? "";

  if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return Response.json({ detail: "origin, destination and date are required" }, { status: 400 });
  }
  return springFetch(`/flights/search?origin=${origin}&destination=${destination}&date=${date}`);
}