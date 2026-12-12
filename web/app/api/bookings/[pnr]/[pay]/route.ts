import { springFetch } from "@/lib/bff";

export async function POST(req: Request, ctx: { params: Promise<{ pnr: string }> }) {
  const { pnr } = await ctx.params;
  const body = await req.json().catch(() => ({}));

  if (!/^[A-Za-z0-9]{6}$/.test(pnr)) {
    return Response.json({ detail: "Invalid booking reference" }, { status: 400 });
  }
  if (typeof body.payment_token !== "string" || !/^tok_[a-z0-9_]{1,40}$/i.test(body.payment_token)) {
    return Response.json({ detail: "payment_token is required" }, { status: 400 });
  }
  return springFetch(`/bookings/${pnr}/pay`, {
    method: "POST",
    auth: true,
    body: { payment_token: body.payment_token },
  });
}