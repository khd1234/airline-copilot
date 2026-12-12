import { callPending } from "@/lib/pendingProxy";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return callPending(id, "reject", {});
}