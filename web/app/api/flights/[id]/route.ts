import { springFetch } from "@/lib/bff";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[A-Za-z0-9-]{5,60}$/.test(id)) {
    return Response.json({ detail: "Invalid flight id" }, { status: 400 });
  }
  return springFetch(`/flights/${id}`);
}