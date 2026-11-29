import { authenticate } from "@/lib/spring";

export async function POST(req: Request) {
  return authenticate("login", await req.json().catch(() => ({})));
}