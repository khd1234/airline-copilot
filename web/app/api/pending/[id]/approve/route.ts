import { callPending } from "@/lib/pendingProxy";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  // Only forward a well-formed test token, nothing else from the browser.
  const token =
    typeof body.payment_token === "string" && /^tok_[a-z0-9_]{1,40}$/i.test(body.payment_token)
      ? body.payment_token
      : undefined;
  return callPending(id, "approve", token ? { payment_token: token } : {});
}