import { springFetch } from "@/lib/bff";

export async function POST(_req: Request, ctx: { params: Promise<{ pnr: string }> }) {
  const { pnr } = await ctx.params;
  if (!/^[A-Za-z0-9]{6}$/.test(pnr)) {
    return Response.json({ detail: "Invalid booking reference" }, { status: 400 });
  }
  return springFetch(`/bookings/${pnr}/cancel`, { method: "POST", auth: true, body: {} });
}