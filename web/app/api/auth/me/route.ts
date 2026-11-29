import { decodePayload, getToken } from "@/lib/session";

export async function GET() {
  const token = await getToken();
  const payload = token ? decodePayload(token) : null;
  const valid = !!payload?.exp && payload.exp * 1000 > Date.now();
  return Response.json(valid ? { loggedIn: true, email: payload?.email } : { loggedIn: false });
}